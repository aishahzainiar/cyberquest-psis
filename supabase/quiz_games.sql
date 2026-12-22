-- Quiz Games: practice questions in nine styles, for every topic, in three levels.
-- Students try until they are right. Answers are checked here, never in the browser.
-- Completing a level gives XP once: 10 (easy), 15 (intermediate) or 20 (hard).
-- Run supabase/xp_badges.sql first. Safe to run more than once. The questions are a separate file.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

-- What data holds for each style:
--   choice     {"options": ["...", "..."], "answer": 0}         the place of the right option
--   truefalse  {"answer": true}
--   match      {"pairs": [["left", "right"], ...]}
--   sort       {"boxes": [{"name": "...", "items": ["...", ...]}, ...]}
--   blanks     {"text": "A [firewall] filters [traffic].", "extra": ["wrong word", ...]}
--   order      {"items": ["first", "second", ...]}
--   scramble   {"word": "PHISHING"}
--   pick       {"right": ["...", ...], "wrong": ["...", ...]}
--   search     {"clues": [["clue", "WORD"], ...]}
create table if not exists public.practice_questions (
  id uuid primary key default gen_random_uuid(),
  code text unique, -- so that the file with the questions can be run again
  topic_id uuid not null references public.topics (id) on delete cascade,
  level text not null check (level in ('easy', 'intermediate', 'hard')),
  style text not null check (style in ('choice', 'truefalse', 'match', 'sort', 'blanks', 'order', 'scramble', 'pick', 'search')),
  question text not null,
  data jsonb not null,
  why text not null, -- shown after the right answer
  is_active boolean not null default true
);
-- The subtopic of the syllabus, such as 1.2. See supabase/syllabus.sql.
alter table public.practice_questions add column if not exists subtopic text;
create index if not exists practice_questions_topic on public.practice_questions (topic_id, level);

create table if not exists public.practice_answers (
  student_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.practice_questions (id) on delete cascade,
  tries integer not null default 1,
  solved_at timestamptz,
  primary key (student_id, question_id)
);

alter table public.practice_questions enable row level security;
alter table public.practice_answers enable row level security;
-- Both tables are used only by the functions below, so the answers stay hidden.
revoke all on public.practice_questions, public.practice_answers from anon, authenticated;

create or replace function public.practice_shuffle(p_items text[])
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select coalesce(jsonb_agg(s.item), '[]'::jsonb) from (select i.item from unnest(p_items) as i (item) order by random()) s;
$$;

-- The texts of a list in a json value.
create or replace function public.practice_texts(p_list jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(e.value order by e.place), '{}')
  from jsonb_array_elements_text(coalesce(p_list, '[]'::jsonb)) with ordinality as e (value, place);
$$;

-- The right answer as a list. For pick and sort the order of the list does not matter.
create or replace function public.practice_expected(p_style text, p_data jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_style
    when 'choice' then array[p_data -> 'options' ->> (p_data ->> 'answer')::integer]
    when 'truefalse' then array[p_data ->> 'answer']
    when 'match' then (select array_agg(e.value ->> 1 order by e.place) from jsonb_array_elements(p_data -> 'pairs') with ordinality as e (value, place))
    when 'search' then (select array_agg(e.value ->> 1 order by e.place) from jsonb_array_elements(p_data -> 'clues') with ordinality as e (value, place))
    when 'sort' then (select array_agg((b.value ->> 'name') || '>' || i.value)
      from jsonb_array_elements(p_data -> 'boxes') as b (value), jsonb_array_elements_text(b.value -> 'items') as i (value))
    when 'blanks' then (select array_agg(m.found[1] order by m.place)
      from regexp_matches(p_data ->> 'text', '\[([^\]]+)\]', 'g') with ordinality as m (found, place))
    when 'order' then public.practice_texts(p_data -> 'items')
    when 'scramble' then array[p_data ->> 'word']
    when 'pick' then public.practice_texts(p_data -> 'right')
  end;
$$;

-- A square of letters with every word in a row, or every word in a column.
create or replace function public.practice_grid(p_words text[])
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_letters constant text := 'BCDEFGHJKLMNOPQRSTVWYZ';
  v_size integer := greatest(10, cardinality(p_words), (select max(length(w)) from unnest(p_words) w));
  v_places integer[] := (select array_agg(n order by random()) from generate_series(1, v_size) n);
  v_rows text[] := '{}';
  v_word text;
  v_start integer;
begin
  for r in 1..v_size loop
    v_word := coalesce(p_words[v_places[r]], '');
    v_start := floor(random() * (v_size - length(v_word) + 1));
    v_rows := v_rows || (
      select string_agg(case when n > v_start and n <= v_start + length(v_word) then substr(v_word, n - v_start, 1)
        else substr(c_letters, 1 + floor(random() * length(c_letters))::integer, 1) end, '' order by n)
      from generate_series(1, v_size) n);
  end loop;
  if random() < 0.5 then
    v_rows := (select array_agg(t.line order by t.n) from (
      select n, (select string_agg(substr(v_rows[r], n, 1), '' order by r) from generate_series(1, v_size) r) as line
      from generate_series(1, v_size) n) t);
  end if;
  return to_jsonb(v_rows);
end;
$$;

-- What a student may see of a question.
create or replace function public.practice_public(p_style text, p_data jsonb)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select case p_style
    when 'choice' then jsonb_build_object('chips', public.practice_shuffle(public.practice_texts(p_data -> 'options')))
    when 'truefalse' then '{}'::jsonb
    when 'match' then jsonb_build_object(
      'slots', (select jsonb_agg(e.value -> 0 order by e.place) from jsonb_array_elements(p_data -> 'pairs') with ordinality as e (value, place)),
      'chips', public.practice_shuffle(public.practice_expected('match', p_data)))
    when 'sort' then jsonb_build_object(
      'slots', (select jsonb_agg(e.value -> 'name' order by e.place) from jsonb_array_elements(p_data -> 'boxes') with ordinality as e (value, place)),
      'chips', public.practice_shuffle((select array_agg(i.value)
        from jsonb_array_elements(p_data -> 'boxes') as b (value), jsonb_array_elements_text(b.value -> 'items') as i (value))))
    when 'blanks' then jsonb_build_object(
      'parts', to_jsonb(regexp_split_to_array(p_data ->> 'text', '\[[^\]]+\]')),
      'chips', public.practice_shuffle(public.practice_expected('blanks', p_data) || public.practice_texts(p_data -> 'extra')))
    when 'order' then jsonb_build_object('chips', public.practice_shuffle(public.practice_texts(p_data -> 'items')))
    when 'scramble' then jsonb_build_object('chips', public.practice_shuffle(string_to_array(p_data ->> 'word', null)))
    when 'pick' then jsonb_build_object('count', jsonb_array_length(p_data -> 'right'),
      'chips', public.practice_shuffle(public.practice_texts(p_data -> 'right') || public.practice_texts(p_data -> 'wrong')))
    when 'search' then jsonb_build_object(
      'slots', (select jsonb_agg(e.value -> 0 order by e.place) from jsonb_array_elements(p_data -> 'clues') with ordinality as e (value, place)),
      'grid', public.practice_grid(public.practice_expected('search', p_data)))
  end;
$$;

-- Every topic and level, with how many questions the caller has solved.
create or replace function public.practice_overview()
returns table (topic_number integer, title text, level text, total bigint, solved bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select t.topic_number, t.title, q.level, count(*), count(a.solved_at)
  from public.practice_questions q
  join public.topics t on t.id = q.topic_id and t.is_active
  left join public.practice_answers a on a.question_id = q.id and a.student_id = auth.uid()
  where q.is_active
  group by t.topic_number, t.title, q.level
  order by t.topic_number, array_position(array['easy', 'intermediate', 'hard'], q.level);
$$;

-- The questions of one level in a new order, without their answers.
create or replace function public.practice_round(p_topic integer, p_level text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select jsonb_build_object('title', t.title, 'questions', (
    select coalesce(jsonb_agg(public.practice_public(q.style, q.data) || jsonb_build_object(
      'id', q.id, 'style', q.style, 'question', q.question, 'subtopic', q.subtopic, 'solved', q.solved)), '[]'::jsonb)
    from (
      select p.*, exists (
        select 1 from public.practice_answers a
        where a.question_id = p.id and a.student_id = auth.uid() and a.solved_at is not null) as solved
      from public.practice_questions p
      where p.topic_id = t.id and p.level = p_level and p.is_active
      order by p.subtopic nulls last, random()
    ) q))
  from public.topics t
  where t.topic_number = p_topic and t.is_active;
$$;

-- Checks one answer. "right" says for every part of the answer whether it is right.
-- After three wrong tries the answer is shown too, so nobody gets stuck.
create or replace function public.answer_practice(p_question uuid, p_answer text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_role text;
  v_class uuid;
  v_topic text;
  v_xp integer;
  q public.practice_questions;
  v_want text[];
  v_right boolean[];
  v_solved boolean;
  v_tries integer;
  v_new_xp integer := 0;
begin
  select p.role into v_role from public.profiles p where p.id = v_student;
  if v_role is null then
    raise exception 'Please log in first.';
  end if;
  select p.* into q from public.practice_questions p where p.id = p_question and p.is_active;
  select t.title into v_topic from public.topics t where t.id = q.topic_id and t.is_active;
  if v_topic is null then
    raise exception 'This question is not available.';
  end if;
  if coalesce(cardinality(p_answer), 0) not between 1 and 60 then
    raise exception 'Please answer the question first.';
  end if;

  v_want := public.practice_expected(q.style, q.data);
  if q.style in ('pick', 'sort') then
    select array_agg(a.part = any (v_want) order by a.place),
      count(distinct a.part) = cardinality(p_answer) into v_right, v_solved
    from unnest(p_answer) with ordinality as a (part, place);
  else
    select array_agg(a.part is not distinct from v_want[a.place] order by a.place), true into v_right, v_solved
    from unnest(p_answer) with ordinality as a (part, place);
  end if;
  v_solved := v_solved and cardinality(p_answer) = cardinality(v_want) and true = all (v_right);

  insert into public.practice_answers as a (student_id, question_id, solved_at)
  values (v_student, q.id, case when v_solved then now() end)
  on conflict (student_id, question_id) do update set
    tries = a.tries + case when a.solved_at is null then 1 else 0 end,
    solved_at = coalesce(a.solved_at, excluded.solved_at)
  returning a.tries into v_tries;

  if v_solved and not exists (
    select 1 from public.practice_questions o
    where o.topic_id = q.topic_id and o.level = q.level and o.is_active and not exists (
      select 1 from public.practice_answers a
      where a.question_id = o.id and a.student_id = v_student and a.solved_at is not null)
  ) then
    -- XP belongs to a class. Lecturers and admins get a class they can manage.
    select c.id into v_class
    from public.classes c
    left join public.student_enrolments e on e.class_id = c.id and e.student_id = v_student
    where c.is_active and (e.student_id is not null or v_role = 'admin' or (v_role = 'lecturer' and exists (
      select 1 from public.lecturer_classes lc where lc.class_id = c.id and lc.lecturer_id = v_student)))
    order by e.enrolled_at desc nulls last, c.id
    limit 1;
    if v_class is not null then
      v_xp := case q.level when 'easy' then 10 when 'intermediate' then 15 else 20 end;
      insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
      values (v_student, v_class, 'bonus', 'practice:' || q.topic_id || ':' || q.level || ':' || v_student, v_xp,
        'Quiz Games, ' || q.level || ': ' || v_topic)
      on conflict (event_key) do nothing
      returning xp_earned into v_new_xp;
      perform public.award_student_rewards(v_student);
    end if;
  end if;

  return jsonb_build_object('is_correct', v_solved, 'right', to_jsonb(v_right), 'xp', coalesce(v_new_xp, 0),
    'why', case when v_solved then q.why end,
    'answer', case when not v_solved and v_tries >= 3 then to_jsonb(v_want) end);
end;
$$;

revoke all on function
  public.practice_shuffle(text[]), public.practice_texts(jsonb), public.practice_expected(text, jsonb),
  public.practice_grid(text[]), public.practice_public(text, jsonb), public.practice_overview(),
  public.practice_round(integer, text), public.answer_practice(uuid, text[])
  from public, anon, authenticated;
grant execute on function
  public.practice_overview(), public.practice_round(integer, text), public.answer_practice(uuid, text[])
  to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'Quiz Games are ready' as result;
