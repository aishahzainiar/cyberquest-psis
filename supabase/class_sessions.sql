-- Classes with an opening and a closing time, and a fresh start in every class.
--   * A lecturer sets when a class opens and closes. Outside that time its students cannot learn in it.
--   * Every class has its own steps: notes, case studies, quizzes and surveys. A student who repeats the course
--     starts again in the new class, and the results of the old class stay with the old class.
--   * The practice (Cyber Labs, Tool Simulator, Cyber Games and Quiz Games) belongs to a class too. Games can still
--     be played without a class. That work moves to the next class that the student joins.
--   * Lecturers see the Quiz Games of their students.
--   * XP and badges stay with the student. The same work never gives XP twice.
--
-- Run lecturer_space.sql, surveys.sql, leaderboard.sql and staff_learning.sql first. Run this file again after
-- running any other file of this folder again. Safe to run more than once.
begin;

do $$
begin
  if to_regclass('public.class_details') is null then
    raise exception 'Please run supabase/lecturer_space.sql first, then run this file again.';
  end if;
  if to_regprocedure('public.my_surveys()') is null then
    raise exception 'Please run supabase/surveys.sql first, then run this file again.';
  end if;
  if to_regclass('public.player_enrolments') is null then
    raise exception 'Please run supabase/staff_learning.sql first, then run this file again.';
  end if;
end;
$$;

-- ------------------------------------------------------------------ the time of a class

-- Without a time, a class is open until its lecturer ends it.
alter table public.class_details add column if not exists open_from timestamptz;
alter table public.class_details add column if not exists open_until timestamptz;

-- 'soon', 'open', 'closed' (its time is over) or 'ended' (by the lecturer or an admin)
create or replace function public.class_status(p_class uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when c.is_active is false then 'ended' when d.open_until <= now() then 'closed'
    when d.open_from > now() then 'soon' else 'open' end
  from public.classes c left join public.class_details d on d.class_id = c.id where c.id = p_class;
$$;

create or replace function public.class_is_open(p_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.class_status(p_class) = 'open', false);
$$;
revoke all on function public.class_status(uuid), public.class_is_open(uuid) from public, anon, authenticated;

-- The class that a student opened last.
create table if not exists public.current_class (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  class_id uuid not null -- a class that is gone or closed is passed over
);
alter table public.current_class enable row level security;
revoke all on public.current_class from anon, authenticated;

-- The class that the caller learns in now: the one they opened last, or else the newest one. Null for staff.
create or replace function public.my_class()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.class_id
  from public.student_enrolments e
  join public.profiles p on p.id = e.student_id and p.role = 'student'
  left join public.current_class k on k.student_id = e.student_id and k.class_id = e.class_id
  where e.student_id = auth.uid() and public.class_is_open(e.class_id)
  order by k.class_id is null, e.enrolled_at desc nulls last, e.class_id
  limit 1;
$$;
revoke all on function public.my_class() from public, anon;
grant execute on function public.my_class() to authenticated;

-- Games, labs and quizzes take the class of a student from here: only open classes, and the current one first.
create or replace view public.player_enrolments as
  select e.student_id, e.class_id,
    case when k.class_id is not null then 'infinity'::timestamptz else e.enrolled_at end as enrolled_at
  from public.student_enrolments e
  left join public.current_class k on k.student_id = e.student_id and k.class_id = e.class_id
  where public.class_is_open(e.class_id)
  union all
  select p.id, c.id, null
  from public.profiles p
  cross join lateral (
    select a.id from public.classes a
    where a.is_active
    order by exists (
      select 1 from public.lecturer_classes lc where lc.class_id = a.id and lc.lecturer_id = p.id
    ) desc, a.class_name, a.id
    limit 1
  ) c
  where p.role in ('lecturer', 'admin');
revoke all on public.player_enrolments from public, anon, authenticated;

-- ------------------------------------------------------------------ every step belongs to a class

-- The steps made before this file belong to the class in which the student did the most work,
-- or else to the first class of the student.
do $$
declare
  v_table text;
  v_row record;
  v_new boolean := false;
begin
  create temporary table old_class on commit drop as
  select p.id as student_id, coalesce(
    (select w.class_id from (
        select x.class_id from public.xp_transactions x where x.student_id = p.id
        union all select a.class_id from public.quiz_attempts a where a.student_id = p.id
      ) w join public.classes c on c.id = w.class_id
      group by w.class_id order by count(*) desc, w.class_id limit 1),
    (select e.class_id from public.student_enrolments e where e.student_id = p.id
      order by e.enrolled_at nulls last, e.class_id limit 1)) as class_id
  from public.profiles p where p.role = 'student';

  foreach v_table in array array['subtopic_progress', 'learning_progress', 'mission_answers', 'survey_responses',
    'cyber_lab_answers', 'cyber_lab_completions', 'sim_answers', 'sim_completions',
    'summit_scores', 'cyber_game_scores', 'practice_answers'] loop
    continue when to_regclass('public.' || v_table) is null; -- a part that this website does not have yet
    if not exists (select 1 from pg_catalog.pg_attribute a
      where a.attrelid = ('public.' || v_table)::regclass and a.attname = 'class_id' and not a.attisdropped) then
      execute format('alter table public.%I add column class_id uuid references public.classes (id)', v_table);
      execute format('alter table public.%I disable trigger user', v_table);
      execute format('update public.%I t set class_id = o.class_id from old_class o where o.student_id = t.student_id', v_table);
      execute format('alter table public.%I enable trigger user', v_table);
    end if;
    execute format('alter table public.%I alter column class_id set default public.my_class()', v_table);

    -- A step was done once by a student. Now it is done once in every class.
    for v_row in
      select i.relname as index_name, k.conname
      from pg_catalog.pg_index x
      join pg_catalog.pg_class i on i.oid = x.indexrelid
      left join pg_catalog.pg_constraint k on k.conindid = x.indexrelid and k.conrelid = x.indrelid
      where x.indrelid = ('public.' || v_table)::regclass and x.indisunique
        and exists (select 1 from pg_catalog.pg_attribute a
          where a.attrelid = x.indrelid and a.attnum = any (x.indkey) and a.attname = 'student_id')
        and not exists (select 1 from pg_catalog.pg_attribute a
          where a.attrelid = x.indrelid and a.attnum = any (x.indkey) and a.attname = 'class_id')
    loop
      if v_row.conname is not null then
        execute format('alter table public.%I drop constraint %I', v_table, v_row.conname);
      else
        execute format('drop index public.%I', v_row.index_name);
      end if;
    end loop;
  end loop;
end;
$$;

create unique index if not exists subtopic_progress_once on public.subtopic_progress
  (student_id, topic_id, subtopic, class_id) nulls not distinct;
create unique index if not exists learning_progress_once on public.learning_progress
  (student_id, topic_id, class_id) nulls not distinct;
create unique index if not exists mission_answers_once on public.mission_answers
  (student_id, step_id, class_id) nulls not distinct;
create unique index if not exists survey_responses_once on public.survey_responses
  (student_id, topic_id, phase, class_id) nulls not distinct;
do $$
declare
  v_part text[];
begin
  foreach v_part slice 1 in array array[
    ['cyber_lab_answers', 'student_id, lab_id, task_number'], ['cyber_lab_completions', 'student_id, lab_id'],
    ['sim_answers', 'student_id, lab_id, task_number'], ['sim_completions', 'student_id, lab_id'],
    ['summit_scores', 'student_id'], ['cyber_game_scores', 'student_id, game_id'],
    ['practice_answers', 'student_id, question_id']
  ] loop
    continue when to_regclass('public.' || v_part[1]) is null;
    execute format('create unique index if not exists %I on public.%I (%s, class_id) nulls not distinct',
      v_part[1] || '_once', v_part[1], v_part[2]);
  end loop;
end;
$$;

-- A student sees the steps of the current class only, so the website needs no filter of its own.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['subtopic_progress', 'learning_progress', 'mission_answers', 'quiz_attempts',
    'cyber_lab_answers', 'cyber_lab_completions', 'sim_answers', 'summit_scores', 'cyber_game_scores'] loop
    continue when to_regclass('public.' || v_table) is null;
    execute format('drop policy if exists "Own steps of the current class" on public.%I', v_table);
    execute format('create policy "Own steps of the current class" on public.%I as restrictive for select to authenticated
      using (student_id <> (select auth.uid()) or (select public.is_staff()) or class_id is not distinct from (select public.my_class()))', v_table);
  end loop;
end;
$$;

-- No step without an open class.
create or replace function public.check_class_open()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_staff() and (new.class_id is null or not public.class_is_open(new.class_id)) then
    raise exception 'Your class is not open. Go to My Dashboard and open your class first.';
  end if;
  return new;
end;
$$;
revoke all on function public.check_class_open() from public, anon, authenticated;
do $$
declare
  v_table text;
begin
  foreach v_table in array array['subtopic_progress', 'mission_answers', 'quiz_attempts', 'survey_responses'] loop
    execute format('drop trigger if exists check_class_open on public.%I', v_table);
    execute format('create trigger check_class_open before insert on public.%I
      for each row execute function public.check_class_open()', v_table);
  end loop;
end;
$$;

-- Work that a student did without a class counts in the next class that the student joins.
create or replace function public.adopt_steps()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_table text;
begin
  foreach v_table in array array['subtopic_progress', 'learning_progress', 'mission_answers', 'survey_responses',
    'cyber_lab_answers', 'cyber_lab_completions', 'sim_answers', 'sim_completions',
    'summit_scores', 'cyber_game_scores', 'practice_answers'] loop
    continue when to_regclass('public.' || v_table) is null; -- a part that this website does not have yet
    execute format('update public.%1$I t set class_id = $1 where t.student_id = $2 and t.class_id is null
      and not exists (select 1 from public.%1$I o where o.student_id = $2 and o.class_id = $1)', v_table)
    using new.class_id, new.student_id;
  end loop;
  return null;
end;
$$;
revoke all on function public.adopt_steps() from public, anon, authenticated;
drop trigger if exists adopt_steps on public.student_enrolments;
create trigger adopt_steps after insert on public.student_enrolments
  for each row execute function public.adopt_steps();

-- ------------------------------------------------------------------ the functions that look at the steps

-- Changes one text in a function that is installed. A function that was changed before is left alone.
create or replace function pg_temp.change_function(p_name text, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  v_oid oid;
  v_text text;
begin
  select p.oid into strict v_oid from pg_catalog.pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname = p_name;
  v_text := replace(pg_catalog.pg_get_functiondef(v_oid), E'\r', '');
  if strpos(v_text, p_new) > 0 then return; end if;
  if strpos(v_text, p_old) = 0 then
    raise exception 'The function % has a different version. Nothing was changed.', p_name;
  end if;
  execute replace(v_text, p_old, p_new);
end;
$$;

do $$
declare
  v_name text;
  v_change text[];
  v_old text;
  c constant text := ' is not distinct from public.my_class()';
  m constant text := '.class_id is not distinct from (select public.my_class())';
begin
  foreach v_name in array array['start_quiz', 'answer_mission_step', 'award_student_rewards'] loop
    if not exists (select 1 from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname = v_name and strpos(p.prosrc, 'player_enrolments') > 0) then
      raise exception 'Please run supabase/staff_learning.sql first, then run this file again.';
    end if;
  end loop;

  foreach v_change slice 1 in array array[
    ['finish_subtopic', 's.subtopic = n.subtopic', 's.subtopic = n.subtopic and s.class_id' || c],
    ['finish_subtopic', 'on conflict (student_id, topic_id)', 'on conflict (student_id, topic_id, class_id)'],
    ['finish_subtopic', 'l.topic_id = p_topic and l.notes_completed', 'l.topic_id = p_topic and l.notes_completed and l.class_id' || c],
    ['answer_mission_step', 'a.step_id = s.id', 'a.step_id = s.id and a.class_id' || c],
    ['answer_mission_step', 'on conflict (student_id, step_id)', 'on conflict (student_id, step_id, class_id)'],
    ['answer_mission_step', 'on conflict (student_id, topic_id)', 'on conflict (student_id, topic_id, class_id)'],
    ['start_quiz', 'a.status = ''in_progress''', 'a.status = ''in_progress'' and (public.is_staff() or a.class_id = public.my_class())'],
    ['check_topic_order', 'p.topic_id = v_topic and p.notes_completed', 'p.topic_id = v_topic and p.notes_completed and p.class_id is not distinct from new.class_id'],
    ['check_topic_order', 'a.step_id = s.id', 'a.step_id = s.id and a.class_id is not distinct from new.class_id'],
    ['my_surveys', 'r.phase = f.phase', 'r.phase = f.phase and r.class_id' || c],
    ['get_survey', 'r.phase = p_phase', 'r.phase = p_phase and r.class_id' || c],
    ['submit_survey', 'where e.student_id = v_student)', 'where e.student_id = v_student and c.id = public.my_class())'],
    ['submit_survey', 's.topic_id = v_topic)', 's.topic_id = v_topic and s.class_id' || c || ')'],
    ['submit_survey', 'l.topic_id = v_topic and l.notes_completed)', 'l.topic_id = v_topic and l.notes_completed and l.class_id' || c || ')'],
    ['submit_survey', 'a.topic_id = v_topic)', 'a.topic_id = v_topic and a.class_id' || c || ')'],
    ['survey_admin', '''class_name'', r.class_name,', '''class_name'', r.class_name, ''class_id'', r.class_id,'],
    ['class_leaderboard', E'from public.student_enrolments e\n', E'from public.player_enrolments e\n'],
    ['board_access', 'where k.board_id = b.id and e.student_id = p.id)', 'where k.board_id = b.id and e.student_id = p.id and public.class_is_open(k.class_id))']
  ] loop
    perform pg_temp.change_function(v_change[1], v_change[2], v_change[3]);
  end loop;

  -- The parts that a website may not have yet. A simulator lab is open when it is open in the current class.
  if to_regclass('public.sim_access') is not null then
    foreach v_name in array array['my_open_sims', 'answer_sim_task'] loop
      select case when strpos(p.prosrc, 'on c.id = a.class_id and c.is_active') > 0 then 'on c.id = a.class_id and c.is_active'
        else 'on c.id = a.class_id and public.class_is_open(c.id)' end into v_old
      from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_name;
      perform pg_temp.change_function(v_name, v_old, 'on c.id = a.class_id and c.id = (select public.my_class())');
    end loop;
  end if;
  foreach v_change slice 1 in array array[
    ['answer_cyber_lab', 'a.student_id = v_student and a.lab_id', 'a.student_id = v_student and a' || m || ' and a.lab_id'],
    ['answer_cyber_lab', 'on conflict (student_id, lab_id, task_number)', 'on conflict (student_id, lab_id, task_number, class_id)'],
    ['answer_sim_task', 'a.student_id = v_student and a.lab_id', 'a.student_id = v_student and a' || m || ' and a.lab_id'],
    ['answer_sim_task', 'on conflict (student_id, lab_id, task_number)', 'on conflict (student_id, lab_id, task_number, class_id)'],
    ['sim_class_progress', 'k.student_id = p.id and k.lab_id', 'k.student_id = p.id and k.class_id = p_class and k.lab_id'],
    ['sim_class_progress', 'where a.student_id = p.id', 'where a.class_id = p_class and a.student_id = p.id'],
    ['send_summit_message', 'on conflict (student_id)', 'on conflict (student_id, class_id)'],
    ['answer_cyber_game', 'on conflict (student_id, game_id)', 'on conflict (student_id, game_id, class_id)'],
    ['answer_practice', '(e.student_id is not null or', '((e.student_id is not null and public.class_is_open(c.id)) or'],
    -- The XP goes to the current class.
    ['answer_practice', 'order by e.enrolled_at desc nulls last, c.id', 'order by c.id is distinct from (select public.my_class()), e.enrolled_at desc nulls last, c.id'],
    ['answer_practice', 'on conflict (student_id, question_id)', 'on conflict (student_id, question_id, class_id)'],
    ['answer_practice', 'a.question_id = o.id and a.student_id', 'a.question_id = o.id and a' || m || ' and a.student_id'],
    ['practice_overview', 'a.question_id = q.id and a.student_id', 'a.question_id = q.id and a' || m || ' and a.student_id'],
    ['practice_round', 'a.question_id = p.id and a.student_id', 'a.question_id = p.id and a' || m || ' and a.student_id'],
    -- After an admin deletes a part, "all parts done" is counted for every class on its own.
    ['content_delete', 'select distinct on (x.student_id) x.student_id,', 'select distinct on (x.student_id, x.class_id) x.student_id, x.class_id,'],
    ['content_delete', 'y.student_id = x.student_id and', 'y.student_id = x.student_id and y.class_id is not distinct from x.class_id and'],
    ['content_delete', 'l.student_id = x.student_id and', 'l.student_id = x.student_id and l.class_id is not distinct from x.class_id and'],
    ['content_delete', 'order by x.student_id, s.', 'order by x.student_id, x.class_id, s.'],
    ['content_delete', 'a.student_id = last.student_id and', 'a.student_id = last.student_id and a.class_id is not distinct from last.class_id and'],
    ['content_delete', 'y.student_id = a.student_id)', 'y.student_id = a.student_id and y.class_id is not distinct from a.class_id)'],
    ['content_delete', 'd.student_id = a.student_id)', 'd.student_id = a.student_id and d.class_id is not distinct from a.class_id)']
  ] loop
    continue when not exists (select 1 from pg_catalog.pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname = v_change[1]);
    perform pg_temp.change_function(v_change[1], v_change[2], v_change[3]);
  end loop;
end;
$$;

-- ------------------------------------------------------------------ the classes of a student

create or replace function public.student_classes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'full_name', c.class_name, 'description', c.description, 'joined', e.enrolled_at,
    'status', s.status, 'open_from', d.open_from, 'open_until', d.open_until, 'current', c.id = m.id,
    'lecturers', (select coalesce(jsonb_agg(p.full_name order by p.full_name), '[]')
      from public.lecturer_classes lc join public.profiles p on p.id = lc.lecturer_id where lc.class_id = c.id)
  ) order by array_position(array['open', 'soon', 'closed', 'ended'], s.status), e.enrolled_at desc nulls last, c.id), '[]')
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  left join public.class_details d on d.class_id = c.id
  cross join lateral (select public.class_status(c.id) as status) s
  cross join (select public.my_class() as id) m
  where e.student_id = auth.uid();
$$;

-- The student goes into one of their classes.
create or replace function public.open_class(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.student_enrolments e join public.profiles p on p.id = e.student_id and p.role = 'student'
    where e.student_id = auth.uid() and e.class_id = p_id) then
    raise exception 'You are not in this class.';
  end if;
  if not public.class_is_open(p_id) then raise exception 'This class is not open now.'; end if;
  insert into public.current_class (student_id, class_id) values (auth.uid(), p_id)
  on conflict (student_id) do update set class_id = excluded.class_id;
end;
$$;

-- A student joins with the code of the class, also before it opens. Answers its name.
create or replace function public.join_class(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class uuid;
  v_name text;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student') then
    raise exception 'Only students can join a class.';
  end if;
  select c.id, c.class_name into v_class, v_name
  from public.class_details d join public.classes c on c.id = d.class_id where d.code = public.clean_code(p_code);
  if v_class is null then raise exception 'There is no class with this code. Please check it with your lecturer.'; end if;
  if public.class_status(v_class) in ('closed', 'ended') then
    raise exception 'This class has ended. Please ask your lecturer for the new code.';
  end if;
  perform 1 from public.profiles p where p.id = auth.uid() for update; -- a second click waits
  if exists (select 1 from public.student_enrolments e where e.student_id = auth.uid() and e.class_id = v_class) then
    raise exception 'You are already in this class.';
  end if;
  insert into public.student_enrolments (student_id, class_id) values (auth.uid(), v_class);
  insert into public.current_class (student_id, class_id) values (auth.uid(), v_class)
  on conflict (student_id) do update set class_id = excluded.class_id;
  return v_name;
end;
$$;

-- ------------------------------------------------------------------ the classes of a lecturer

create or replace function public.my_classes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'full_name', c.class_name, 'session', x.session, 'description', c.description, 'code', d.code,
    'name', case when x.session <> '' then left(c.class_name, -char_length(' · ' || x.session)) else c.class_name end,
    'is_active', c.is_active is not false, 'status', public.class_status(c.id),
    'open_from', d.open_from, 'open_until', d.open_until,
    'students', (select count(*) from public.student_enrolments e where e.class_id = c.id)
  ) order by d.created_at desc, c.class_name), '[]')
  from public.classes c
  join public.class_details d on d.class_id = c.id
  -- An admin may have changed the name in Manage Classes.
  cross join lateral (select case when d.session <> '' and right(c.class_name, char_length(' · ' || d.session)) = ' · ' || d.session
    then d.session else '' end as session) x
  where exists (select 1 from public.lecturer_classes lc where lc.class_id = c.id and lc.lecturer_id = auth.uid())
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'lecturer');
$$;

-- Saves a class together with its time. The rest of the work is in save_my_class of lecturer_space.sql.
create or replace function public.save_class_session(p_id uuid, p_name text, p_session text, p_description text,
  p_active boolean, p_from timestamptz, p_until timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_active is not false then
    if p_from is null or p_until is null then raise exception 'Choose when the class opens and when it closes.'; end if;
    if p_until <= p_from then raise exception 'The class must close after it opens.'; end if;
    if p_until <= now() then raise exception 'The closing time is over already. Choose a later one.'; end if;
  end if;
  v_id := public.save_my_class(p_id, p_name, p_session, p_description, p_active);
  update public.class_details set open_from = p_from, open_until = p_until where class_id = v_id;
  return v_id;
end;
$$;

-- How many questions of the Quiz Games every student of a class has solved in that class.
create or replace function public.class_practice(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p where p.id = auth.uid() and (p.role = 'admin' or (p.role = 'lecturer' and exists (
      select 1 from public.lecturer_classes lc where lc.class_id = p_class and lc.lecturer_id = p.id)))
  ) then
    raise exception 'Please choose one of your classes.';
  end if;
  if to_regclass('public.practice_answers') is null then
    return jsonb_build_object('levels', '[]'::jsonb, 'solved', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'levels', (select coalesce(jsonb_agg(l), '[]') from (
      select t.topic_number as topic, q.level, count(*) as total
      from public.practice_questions q join public.topics t on t.id = q.topic_id and t.is_active
      where q.is_active group by t.topic_number, q.level order by t.topic_number) l),
    'solved', (select coalesce(jsonb_agg(d), '[]') from (
      select a.student_id as student, t.topic_number as topic, q.level, count(*) as count
      from public.practice_answers a
      join public.practice_questions q on q.id = a.question_id and q.is_active
      join public.topics t on t.id = q.topic_id and t.is_active
      where a.class_id = p_class and a.solved_at is not null
      group by a.student_id, t.topic_number, q.level) d));
end;
$$;

revoke all on function public.class_practice(uuid), public.student_classes(), public.open_class(uuid), public.join_class(text), public.my_classes(),
  public.save_class_session(uuid, text, text, text, boolean, timestamptz, timestamptz) from public, anon;
grant execute on function public.class_practice(uuid), public.student_classes(), public.open_class(uuid), public.join_class(text), public.my_classes(),
  public.save_class_session(uuid, text, text, text, boolean, timestamptz, timestamptz) to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'Classes with a time are ready, with their own practice' as result,
  (select count(*) from public.classes c where public.class_is_open(c.id)) as open_classes,
  (select count(*) from public.learning_progress where class_id is not null) as chapters_kept;
