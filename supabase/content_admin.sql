-- Content Manager: admins view, add, edit, hide, delete and verify all learning content.
-- Every function checks that the caller is an admin, so students still cannot read any answer.
-- Run the other files in this folder first. Safe to run more than once.
begin;

do $$
begin
  if to_regclass('public.mission_steps') is null or to_regclass('public.pop_quiz_questions') is null
    or to_regclass('public.quiz_answer_keys') is null then
    raise exception 'Please run quiz.sql, missions.sql and pop_quiz.sql first, then run this file again.';
  end if;
  if to_regclass('public.subtopic_progress') is null then
    raise exception 'Please run syllabus.sql first, then run this file again.';
  end if;
end;
$$;

-- A row means that an admin has checked the item. Editing the item removes its row.
create table if not exists public.content_checks (
  kind text not null,
  item_id text not null,
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz not null default now(),
  primary key (kind, item_id)
);
alter table public.content_checks enable row level security;
revoke all on public.content_checks from anon, authenticated;

create or replace function public.is_content_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- What the Content Manager knows about each kind of content.
--   id_sql      the id of a row t, as text
--   parent_col  the column that points to what the item belongs to
--   number_col  the column that holds its place in the list
--   used_sql    how many students have worked on it
--   unit_kind   what is verified: a step belongs to its mission, a task to its lab
create or replace function public.content_kind(p_kind text)
returns table (tbl text, id_sql text, parent_col text, number_col text, order_sql text, cols text[],
  used_sql text, children_sql text, unit_kind text)
language sql
stable
set search_path = ''
as $$
  select k.tbl, k.id_sql, k.parent_col, k.number_col, k.order_sql, k.cols, k.used_sql, k.children_sql, k.unit_kind
  from (values
    ('topic', 'topics', 't.id::text', null, 'topic_number', 't.topic_number',
      array['title', 'description', 'is_active'],
      'select count(*) from (select student_id from public.learning_progress where topic_id = t.id
        union select student_id from public.quiz_attempts where topic_id = t.id
        union select a.student_id from public.mission_answers a join public.mission_steps s on s.id = a.step_id
          join public.missions m on m.id = s.mission_id where m.topic_id = t.id) u',
      '0', 'topic'),
    ('note', 'learning_notes', 't.id::text', 'topic_id', 'note_order', 't.note_order, t.title',
      array['subtopic', 'title', 'content'], '0', '0', 'note'),
    ('pop', 'pop_quiz_questions', 't.id::text', 'topic_id', 'after_note', 't.after_note',
      array['after_note', 'question', 'options', 'correct_option'], '0', '0', 'pop'),
    ('mission', 'missions', 't.id::text', 'topic_id', null, 't.title, t.id',
      array['title', 'description', 'xp_reward', 'is_active'],
      'select count(distinct a.student_id) from public.mission_answers a
        join public.mission_steps s on s.id = a.step_id where s.mission_id = t.id',
      'select count(*) from public.mission_steps s where s.mission_id = t.id', 'mission'),
    ('step', 'mission_steps', 't.id::text', 'mission_id', 'step_number', 't.step_number',
      array['situation', 'question', 'options', 'correct_option', 'feedback'],
      'select count(*) from public.mission_answers a where a.step_id = t.id', '0', 'mission'),
    ('question', 'quiz_questions', 't.id::text', 'topic_id', 'question_number', 't.question_order, t.question_number',
      array['subtopic', 'question_type', 'question_text', 'question_data', 'bloom_level', 'marks', 'is_active'],
      'select count(distinct a.student_id) from public.quiz_responses r
        join public.quiz_attempts a on a.id = r.attempt_id where r.question_id = t.id',
      '0', 'question'),
    ('practice', 'practice_questions', 't.id::text', 'topic_id', null,
      'array_position(array[''easy'', ''intermediate'', ''hard''], t.level), t.subtopic, t.code, t.id',
      array['subtopic', 'level', 'style', 'question', 'data', 'why', 'is_active'],
      'select count(*) from public.practice_answers a where a.question_id = t.id', '0', 'practice'),
    ('level', 'cyber_game_levels', 't.id::text', 'game_id', null, 't.difficulty, t.code',
      array['difficulty', 'level_data', 'answer', 'why', 'careful', 'is_active'], '0', '0', 'level'),
    ('summit', 'summit_messages', 't.id::text', null, null, 't.message',
      array['picture', 'message', 'options', 'correct_person', 'why', 'careful', 'is_active'], '0', '0', 'summit'),
    ('lab', 'cyber_labs', 't.id::text', null, 'lab_number', 't.subtopic, t.lab_number, t.id',
      array['subtopic', 'topic_number', 'title', 'tagline', 'story', 'level', 'minutes', 'picture', 'color', 'xp_reward', 'world', 'is_active'],
      'select count(distinct a.student_id) from public.cyber_lab_answers a where a.lab_id = t.id',
      'select count(*) from public.cyber_lab_tasks k where k.lab_id = t.id', 'lab'),
    ('lab_task', 'cyber_lab_tasks', 't.lab_id || ''#'' || t.task_number', 'lab_id', 'task_number', 't.task_number',
      array['title', 'instruction', 'hint', 'check_keys', 'answer', 'why'],
      'select count(*) from public.cyber_lab_answers a where a.lab_id = t.lab_id and a.task_number = t.task_number',
      '0', 'lab'),
    ('sim', 'sim_labs', 't.id::text', null, 'lab_number',
      'array_position(array[''nmap'', ''wireshark'', ''autopsy'', ''ftk''], t.tool), array_position(array[''easy'', ''intermediate'', ''hard''], t.mode), t.lab_number, t.id',
      array['mode', 'title', 'tagline', 'story', 'minutes', 'picture', 'xp_reward', 'world', 'is_active'],
      'select count(distinct a.student_id) from public.sim_answers a where a.lab_id = t.id',
      'select count(*) from public.sim_tasks k where k.lab_id = t.id', 'sim'),
    ('sim_task', 'sim_tasks', 't.lab_id || ''#'' || t.task_number', 'lab_id', 'task_number', 't.task_number',
      array['title', 'instruction', 'hint', 'check_keys', 'answer', 'why'],
      'select count(*) from public.sim_answers a where a.lab_id = t.lab_id and a.task_number = t.task_number',
      '0', 'sim'),
    ('class_game', 'class_games', 't.id::text', null, null, 't.updated_at desc, t.id',
      array[]::text[], '0', 'jsonb_array_length(t.questions)', 'class_game')
  ) as k (kind, tbl, id_sql, parent_col, number_col, order_sql, cols, used_sql, children_sql, unit_kind)
  where k.kind = p_kind and (select public.is_content_admin());
$$;

-- Joins the check of an item. A class game is edited by its owner, so its check ends at the next edit.
create or replace function public.content_check_join(p_kind text, p_id_sql text)
returns text
language sql
immutable
set search_path = ''
as $$
  select format(' left join public.content_checks c on c.kind = %L and c.item_id = %s', p_kind, p_id_sql)
    || case when p_kind = 'class_game' then ' and c.verified_at >= t.updated_at' else '' end;
$$;

-- The items of one kind, or of one parent, or one item. The world of a lab is sent only for one item.
create or replace function public.content_items(p_kind text, p_parent text default null, p_id text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  k record;
  v_items jsonb;
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  select * into k from public.content_kind(p_kind);
  if k.tbl is null then
    raise exception 'This kind of content does not exist.';
  end if;

  execute format(
    'select coalesce(jsonb_agg(%s || jsonb_build_object(''_id'', %s, ''_used'', (%s), ''_children'', (%s),
        ''_verified_at'', c.verified_at, ''_verified_by'', (select p.full_name from public.profiles p where p.id = c.verified_by)
        %s) order by %s), ''[]''::jsonb)
      from public.%I t %s
      where ($1 is null or %s = $1) and ($2 is null or %s = $2)',
    case when p_id is null and p_kind in ('lab', 'sim') then 'to_jsonb(t) - ''world''' else 'to_jsonb(t)' end,
    k.id_sql, k.used_sql, k.children_sql,
    case p_kind
      when 'question' then ', ''_answer'', (select a.correct_answer from public.quiz_answer_keys a where a.question_id = t.id),
        ''_explanation'', (select a.marking_scheme ->> ''explanation'' from public.quiz_answer_keys a where a.question_id = t.id)'
      when 'class_game' then ', ''_owner'', (select o.full_name from public.profiles o where o.id = t.owner_id)'
      else '' end,
    k.order_sql, k.tbl, public.content_check_join(p_kind, k.id_sql),
    case when k.parent_col is null then '''''' else format('t.%I::text', k.parent_col) end, k.id_sql)
  into v_items using p_parent, p_id;
  return v_items;
end;
$$;

-- How much of everything is verified or hidden. Content that is not in the database yet is left out.
create or replace function public.content_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind text;
  k record;
  v_part jsonb;
  v_all jsonb := '[]'::jsonb;
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  foreach v_kind in array array['topic', 'note', 'pop', 'mission', 'question', 'practice', 'level', 'summit', 'lab', 'sim', 'class_game'] loop
    select * into k from public.content_kind(v_kind);
    continue when to_regclass('public.' || k.tbl) is null;
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(g)), ''[]''::jsonb) from (
        select %L as kind, %s as parent, count(*) as total, count(c.item_id) as verified, count(*) filter (where not %s) as hidden
        from public.%I t %s group by 2) g',
      v_kind,
      case v_kind when 'topic' then 't.id::text' when 'sim' then 't.tool' else
        case when k.parent_col is null then 'null::text' else format('t.%I::text', k.parent_col) end end,
      case when 'is_active' = any (k.cols) then 'coalesce(t.is_active, false)' else 'true' end,
      k.tbl, public.content_check_join(v_kind, k.id_sql))
    into v_part;
    v_all := v_all || v_part;
  end loop;
  return v_all;
end;
$$;

-- Used after a change: the item, or the mission or lab around it, must be checked again.
create or replace function public.content_uncheck(p_kind text, p_id text, p_parent text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.content_checks c
  using public.content_kind(p_kind) k
  where c.kind = k.unit_kind and c.item_id = case when k.unit_kind = p_kind then p_id else p_parent end;
$$;

-- A game needs enough visible levels, or students cannot start it.
create or replace function public.content_check_game(p_kind text, p_parent text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_need integer;
  v_have integer;
begin
  if p_kind = 'level' then
    select g.level_count into v_need from public.cyber_games g where g.id = p_parent;
    select count(*) into v_have from public.cyber_game_levels l where l.game_id = p_parent and l.is_active;
  elsif p_kind = 'summit' then
    v_need := 8;
    select count(*) into v_have from public.summit_messages m where m.is_active;
  end if;
  if v_have < v_need then
    raise exception 'This game needs at least % visible levels. Add or show another one first.', v_need;
  end if;
end;
$$;

-- Changes an item, or adds one when p_id is null. Only the columns in p_values change. Returns the id.
create or replace function public.content_save(p_kind text, p_id text, p_parent text, p_values jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  k record;
  v_cols text[];
  v_id text := p_id;
  v_parent text := p_parent;
  v_values jsonb := p_values;
  v_number integer;
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  select * into k from public.content_kind(p_kind);
  if k.tbl is null or cardinality(k.cols) = 0 then
    raise exception 'This kind of content cannot be changed here.';
  end if;

  if p_id is null then
    if k.parent_col is not null and p_parent is null then
      raise exception 'Please choose where this belongs.';
    end if;
    if p_kind in ('lab', 'sim') then
      raise exception 'Copy a lab to add a new one.';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('content' || p_kind, 0));
    if k.number_col is not null and not v_values ? k.number_col then
      execute format('select coalesce(max(t.%I), 0) + 1 from public.%I t where %s', k.number_col, k.tbl,
        case when k.parent_col is null then 'true' else format('t.%I::text = $1', k.parent_col) end)
      into v_number using p_parent;
      v_values := v_values || jsonb_build_object(k.number_col, v_number);
      if p_kind = 'question' then
        v_values := v_values || jsonb_build_object('question_order', v_number);
      end if;
    end if;
    if k.parent_col is not null then
      v_values := v_values || jsonb_build_object(k.parent_col, p_parent);
    end if;
    if p_kind in ('lab_task', 'sim_task') then
      v_id := p_parent || '#' || v_number;
    else
      v_id := gen_random_uuid()::text;
      v_values := v_values || jsonb_build_object('id', v_id);
    end if;
    if p_kind in ('level', 'summit') then
      v_values := v_values || jsonb_build_object('code', 'admin-' || left(v_id, 8));
    end if;

    select array_agg(a.attname::text) into v_cols
    from pg_catalog.pg_attribute a
    where a.attrelid = to_regclass('public.' || k.tbl) and a.attnum > 0 and not a.attisdropped
      and v_values ? a.attname::text
      and (a.attname::text = any (k.cols) or a.attname in (k.number_col, k.parent_col, 'id', 'code', 'question_order'));
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) r', k.tbl,
      (select string_agg(quote_ident(c), ', ') from unnest(v_cols) c),
      (select string_agg('r.' || quote_ident(c), ', ') from unnest(v_cols) c), k.tbl)
    using v_values;
  else
    select array_agg(c) into v_cols from unnest(k.cols) c where p_values ? c;
    execute format('select %s from public.%I t where %s = $1 for update',
      case when k.parent_col is null then 'null::text' else format('t.%I::text', k.parent_col) end, k.tbl, k.id_sql)
    into strict v_parent using p_id;
    if v_cols is not null then
      execute format('update public.%I t set (%s) = (select %s from jsonb_populate_record(t, $1) r) where %s = $2', k.tbl,
        (select string_agg(quote_ident(c), ', ') from unnest(v_cols) c),
        (select string_agg('r.' || quote_ident(c), ', ') from unnest(v_cols) c), k.id_sql)
      using p_values, p_id;
    end if;
  end if;

  if p_kind = 'question' and p_values ? '_answer' then
    insert into public.quiz_answer_keys as a (question_id, correct_answer, marking_scheme)
    values (v_id::uuid, p_values -> '_answer', jsonb_build_object('explanation', p_values ->> '_explanation'))
    on conflict (question_id) do update set correct_answer = excluded.correct_answer,
      marking_scheme = coalesce(a.marking_scheme, '{}'::jsonb) || excluded.marking_scheme;
  end if;

  if (p_values ->> 'is_active')::boolean is false then
    perform public.content_check_game(p_kind, v_parent);
  end if;
  -- Hiding or showing an item does not change what it says.
  if p_values - 'is_active' <> '{}'::jsonb then
    perform public.content_uncheck(p_kind, v_id, v_parent);
  end if;
  return v_id;
exception
  when no_data_found then
    raise exception 'This item no longer exists. Please reload the page.';
  when unique_violation then
    raise exception 'Another item already uses this place or name.';
  when not_null_violation then
    raise exception 'Please fill in every field.';
  when check_violation then
    raise exception 'One of the values is not allowed here.';
end;
$$;

-- Puts the items of one parent in a new order. p_ids holds all of them.
create or replace function public.content_order(p_kind text, p_parent text, p_ids text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k record;
  v_same boolean;
  v_set text;
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  if p_kind not in ('note', 'step', 'question', 'lab_task', 'sim_task') then
    raise exception 'This kind of content has no order.';
  end if;
  select * into k from public.content_kind(p_kind);
  execute format('select count(*) = cardinality($2) and bool_and(%s = any ($2)) from public.%I t where t.%I::text = $1',
    k.id_sql, k.tbl, k.parent_col) into v_same using p_parent, p_ids;
  if cardinality(p_ids) = 0 then
    return;
  end if;
  if not coalesce(v_same, false) then
    raise exception 'The list has changed. Please reload the page.';
  end if;

  if p_kind = 'note' then
    -- A pop quiz stays behind its own note.
    with moved as (
      select n.note_order as old_place, max(array_position(p_ids, n.id::text)) as new_place
      from public.learning_notes n where n.topic_id::text = p_parent group by n.note_order
    )
    update public.pop_quiz_questions q set after_note = 100000 + m.new_place
    from moved m where q.topic_id::text = p_parent and q.after_note = m.old_place;
    -- Pop quizzes without a note go to the end, where they are not shown.
    update public.pop_quiz_questions q set after_note = 200000 + q.after_note
    where q.topic_id::text = p_parent and q.after_note < 100000;
    update public.pop_quiz_questions q set after_note = case
        when q.after_note < 200000 then q.after_note - 100000
        else cardinality(p_ids) + (select count(*) from public.pop_quiz_questions o
          where o.topic_id = q.topic_id and o.after_note between 200000 and q.after_note) end
    where q.topic_id::text = p_parent;
  end if;

  -- Two rounds, because two items can never have the same number.
  v_set := 'update public.%1$I t set %2$I = x.place + 100000 %5$s from unnest($2) with ordinality x (id, place)
    where t.%3$I::text = $1 and %4$s = x.id';
  execute format(v_set, k.tbl, k.number_col, k.parent_col, k.id_sql,
    case when p_kind = 'question' then ', question_order = x.place' else '' end) using p_parent, p_ids;
  execute format('update public.%1$I t set %2$I = t.%2$I - 100000 where t.%3$I::text = $1', k.tbl, k.number_col, k.parent_col)
  using p_parent;
end;
$$;

-- Deletes an item with everything in it. Work of students is deleted only when p_with_work is true.
-- XP that students have earned always stays.
create or replace function public.content_delete(p_kind text, p_id text, p_with_work boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k record;
  v_parent text;
  v_used bigint;
  v_work text;
  v_ids text[];
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  select * into k from public.content_kind(p_kind);
  if k.tbl is null then
    raise exception 'This kind of content does not exist.';
  end if;
  execute format('select %s, (%s) from public.%I t where %s = $1 for update',
    case when k.parent_col is null then 'null::text' else format('t.%I::text', k.parent_col) end, k.used_sql, k.tbl, k.id_sql)
  into strict v_parent, v_used using p_id;
  if v_used > 0 and not coalesce(p_with_work, false) then
    raise exception 'Students have already worked on this (%). Reload the page, then delete it again or hide it.', v_used;
  end if;

  if p_kind = 'topic' then
    delete from public.quiz_responses r using public.quiz_attempts a where a.id = r.attempt_id and a.topic_id::text = p_id;
    delete from public.quiz_attempts a where a.topic_id::text = p_id;
    delete from public.learning_progress l where l.topic_id::text = p_id;
    delete from public.pop_quiz_questions q where q.topic_id::text = p_id;
    delete from public.missions m where m.topic_id::text = p_id;
    delete from public.learning_notes n where n.topic_id::text = p_id;
  end if;
  if p_kind in ('topic', 'question') then
    delete from public.quiz_responses r using public.quiz_questions q
      where q.id = r.question_id and p_id in (q.id::text, q.topic_id::text);
    delete from public.quiz_answer_keys a using public.quiz_questions q
      where q.id = a.question_id and p_id in (q.id::text, q.topic_id::text);
    delete from public.quiz_questions q where p_id = q.topic_id::text;
  end if;

  execute format('delete from public.%I t where %s = $1', k.tbl, k.id_sql) using p_id;

  -- A mission or lab is completed by an answer. Students whose only open part was deleted
  -- answer their last part again, so that they still get the completion and the XP.
  if p_kind = 'step' then
    delete from public.mission_answers a
    using (
      select distinct on (x.student_id) x.student_id, x.step_id
      from public.mission_answers x join public.mission_steps s on s.id = x.step_id
      where s.mission_id::text = v_parent
        and (select count(*) from public.mission_answers y join public.mission_steps z on z.id = y.step_id
          where y.student_id = x.student_id and z.mission_id = s.mission_id)
          = (select count(*) from public.mission_steps z where z.mission_id = s.mission_id)
        and not exists (select 1 from public.learning_progress l join public.missions m on m.topic_id = l.topic_id
          where l.student_id = x.student_id and m.id = s.mission_id and l.mission_completed)
      order by x.student_id, s.step_number desc
    ) last
    where a.student_id = last.student_id and a.step_id = last.step_id;
  elsif p_kind in ('lab_task', 'sim_task') then
    v_work := case p_kind when 'lab_task' then 'cyber_lab' else 'sim' end;
    execute format('delete from public.%1$s_answers a
      where a.lab_id = $1
        and a.task_number = (select max(k.task_number) from public.%1$s_tasks k where k.lab_id = $1)
        and (select count(*) from public.%1$s_answers y where y.lab_id = $1 and y.student_id = a.student_id)
          = (select count(*) from public.%1$s_tasks k where k.lab_id = $1)
        and not exists (select 1 from public.%1$s_completions d where d.lab_id = $1 and d.student_id = a.student_id)', v_work)
    using v_parent;
  end if;

  if p_kind in ('step', 'lab_task', 'sim_task') then
    execute format('select coalesce(array_agg(%s order by %s), ''{}'') from public.%I t where t.%I::text = $1',
      k.id_sql, k.order_sql, k.tbl, k.parent_col) into v_ids using v_parent;
    perform public.content_order(p_kind, v_parent, v_ids);
  end if;
  perform public.content_check_game(p_kind, v_parent);
  perform public.content_uncheck(p_kind, p_id, v_parent);
exception
  when no_data_found then
    raise exception 'This item no longer exists. Please reload the page.';
  when foreign_key_violation then
    raise exception 'Other records still use this item, so it cannot be deleted. Hide it instead.';
end;
$$;

-- Copies an item with everything in it. Copies that can be hidden start hidden. Returns the new id.
create or replace function public.content_copy(p_kind text, p_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  k record;
  v_new uuid := gen_random_uuid();
  v_id text;
  v_row jsonb;
  v_number integer;
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  if p_kind not in ('mission', 'question', 'practice', 'level', 'summit', 'lab', 'sim', 'class_game') then
    raise exception 'This kind of content cannot be copied.';
  end if;
  select * into k from public.content_kind(p_kind);
  perform pg_advisory_xact_lock(hashtextextended('content' || p_kind, 0));
  execute format('select to_jsonb(t) from public.%I t where %s = $1', k.tbl, k.id_sql) into strict v_row using p_id;

  v_id := case when p_kind in ('lab', 'sim') then p_kind || '-' || left(v_new::text, 8) else v_new::text end;
  v_row := v_row || jsonb_build_object('id', v_id);
  if v_row ? 'is_active' then v_row := v_row || '{"is_active": false}'; end if;
  if v_row ? 'code' then v_row := v_row || jsonb_build_object('code', 'admin-' || left(v_id, 8)); end if;
  if v_row ? 'title' then v_row := v_row || jsonb_build_object('title', left(v_row ->> 'title', 70) || ' (copy)'); end if;
  if p_kind = 'question' then
    select max(q.question_number) + 1 into v_number from public.quiz_questions q where q.topic_id::text = v_row ->> 'topic_id';
    v_row := v_row || jsonb_build_object('question_number', v_number, 'question_order', v_number);
  elsif p_kind = 'lab' then
    v_row := v_row || jsonb_build_object('lab_number', (select max(l.lab_number) + 1 from public.cyber_labs l));
  elsif p_kind = 'sim' then
    v_row := v_row || jsonb_build_object('lab_number', (select max(l.lab_number) + 1 from public.sim_labs l
      where l.tool = v_row ->> 'tool' and l.mode = v_row ->> 'mode'));
  elsif p_kind = 'class_game' then
    v_row := v_row || jsonb_build_object('owner_id', auth.uid(), 'created_at', now(), 'updated_at', now());
  end if;
  execute format('insert into public.%1$I select r.* from jsonb_populate_record(null::public.%1$I, $1) r', k.tbl) using v_row;

  if p_kind = 'question' then
    insert into public.quiz_answer_keys (question_id, correct_answer, marking_scheme)
    select v_new, a.correct_answer, a.marking_scheme from public.quiz_answer_keys a where a.question_id::text = p_id;
  elsif p_kind = 'mission' then
    insert into public.mission_steps (mission_id, step_number, situation, question, options, correct_option, feedback)
    select v_new, s.step_number, s.situation, s.question, s.options, s.correct_option, s.feedback
    from public.mission_steps s where s.mission_id::text = p_id;
  elsif p_kind in ('lab', 'sim') then
    execute format('insert into public.%1$I (lab_id, task_number, title, instruction, hint, check_keys, answer, why)
      select $2, s.task_number, s.title, s.instruction, s.hint, s.check_keys, s.answer, s.why
      from public.%1$I s where s.lab_id = $1', case p_kind when 'lab' then 'cyber_lab_tasks' else 'sim_tasks' end)
    using p_id, v_id;
  end if;
  return v_id;
exception
  when no_data_found then
    raise exception 'This item no longer exists. Please reload the page.';
end;
$$;

-- Marks items as checked by the admin who is logged in, or takes the mark away.
create or replace function public.content_verify(p_kind text, p_ids text[], p_verified boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k record;
begin
  if not public.is_content_admin() then
    raise exception 'Only admins can manage the content.';
  end if;
  select * into k from public.content_kind(p_kind);
  if k.unit_kind is distinct from p_kind then
    raise exception 'This kind of content cannot be verified on its own.';
  end if;
  delete from public.content_checks c where c.kind = p_kind and c.item_id = any (p_ids);
  if p_verified then
    execute format('insert into public.content_checks (kind, item_id, verified_by)
      select %L, %s, auth.uid() from public.%I t where %2$s = any ($1)', p_kind, k.id_sql, k.tbl) using p_ids;
  end if;
end;
$$;

-- When a task of a lab moves, the answers of students move with it.
do $$
declare
  v_pair text[];
  v_name text;
begin
  foreach v_pair slice 1 in array array[['cyber_lab_answers', 'cyber_lab_tasks'], ['sim_answers', 'sim_tasks']] loop
    continue when to_regclass('public.' || v_pair[1]) is null;
    for v_name in
      select c.conname from pg_catalog.pg_constraint c
      where c.conrelid = to_regclass('public.' || v_pair[1]) and c.confrelid = to_regclass('public.' || v_pair[2])
        and c.contype = 'f' and c.confupdtype <> 'c'
    loop
      execute format('alter table public.%1$I drop constraint %2$I,
        add constraint %2$I foreign key (lab_id, task_number)
          references public.%3$I (lab_id, task_number) on delete cascade on update cascade', v_pair[1], v_name, v_pair[2]);
    end loop;
  end loop;

  -- Admins open and change the class games of every lecturer.
  if to_regclass('public.class_games') is not null then
    drop policy if exists "Admins manage all class games" on public.class_games;
    create policy "Admins manage all class games" on public.class_games
      for all to authenticated
      using ((select public.is_content_admin())) with check ((select public.is_content_admin()));
  end if;
end;
$$;

revoke all on function
  public.is_content_admin(), public.content_kind(text), public.content_check_join(text, text),
  public.content_items(text, text, text), public.content_overview(), public.content_uncheck(text, text, text),
  public.content_check_game(text, text), public.content_save(text, text, text, jsonb),
  public.content_order(text, text, text[]), public.content_delete(text, text, boolean),
  public.content_copy(text, text), public.content_verify(text, text[], boolean)
  from public, anon, authenticated;
grant execute on function
  public.is_content_admin(), public.content_items(text, text, text), public.content_overview(),
  public.content_save(text, text, text, jsonb), public.content_order(text, text, text[]),
  public.content_delete(text, text, boolean), public.content_copy(text, text), public.content_verify(text, text[], boolean)
  to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'Content Manager is ready' as result;
