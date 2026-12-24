-- Test Zone: a pre-test, a test for every chapter, a test for all chapters and a post-test.
--   * The pre-test and the post-test have the same questions, so a class can see what it has learned.
--     A student takes each of them once in a class. The lecturer can open one again. They never show the right answers.
--   * The other tests can be taken again. The best score counts, and the answers are explained.
--   * The questions are not in this file. They come in their own file, and an admin can edit them in the Content Manager.
--
-- Run class_sessions.sql and content_admin.sql first, and reports.sql after this file. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.my_class()') is null or to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run xp_badges.sql and class_sessions.sql first, then run this file again.';
  end if;
  if to_regprocedure('public.content_kind(text)') is null then
    raise exception 'Please run content_admin.sql first, then run this file again.';
  end if;
end;
$$;

create table if not exists public.tests (
  id text primary key,
  position integer not null,
  kind text not null check (kind in ('pre', 'chapter', 'all', 'post')),
  topic_number integer,
  title text not null,
  question_set text not null,
  is_active boolean not null default true
);
insert into public.tests (id, position, kind, topic_number, title, question_set) values
  ('pre', 1, 'pre', null, 'Pre-Test', 'prepost'),
  ('ch1', 2, 'chapter', 1, 'Test Chapter 1', 'ch1'),
  ('ch2', 3, 'chapter', 2, 'Test Chapter 2', 'ch2'),
  ('ch3', 4, 'chapter', 3, 'Test Chapter 3', 'ch3'),
  ('ch4', 5, 'chapter', 4, 'Test Chapter 4', 'ch4'),
  ('ch5', 6, 'chapter', 5, 'Test Chapter 5', 'ch5'),
  ('all', 7, 'all', null, 'Test for All Chapters', 'all'),
  ('post', 8, 'post', null, 'Post-Test', 'prepost')
on conflict (id) do nothing;

create table if not exists public.test_questions (
  id uuid primary key default gen_random_uuid(),
  question_set text not null,
  question_number integer not null,
  topic_number integer not null,
  question_text text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  correct_option text not null,
  why text not null default '',
  is_active boolean not null default true,
  unique (question_set, question_number)
);

-- One row for every time that somebody starts a test. parts: { "<chapter>": { score, max } }.
-- reopened: the lecturer lets the student take a pre-test or post-test once more. The newest result then counts.
create table if not exists public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  test_id text not null references public.tests (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  attempt_number integer not null,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  score integer,
  max_score integer,
  parts jsonb,
  answers jsonb,
  reopened boolean not null default false
);
create index if not exists test_attempts_student on public.test_attempts (student_id, test_id);
create index if not exists test_attempts_class on public.test_attempts (class_id);

-- Everything goes through the functions below, so nobody can read the answers.
alter table public.tests enable row level security;
alter table public.test_questions enable row level security;
alter table public.test_attempts enable row level security;
revoke all on public.tests, public.test_questions, public.test_attempts from anon, authenticated;

-- The result that counts, of every person for every test in every class:
-- the newest pre-test and post-test, and the best of the other tests.
create or replace view public.test_results as
  select distinct on (a.class_id, a.student_id, a.test_id) a.class_id, a.student_id, a.test_id, a.score, a.max_score, a.parts,
    a.submitted_at, a.reopened, case when a.max_score > 0 then round(a.score * 100.0 / a.max_score) else 0 end as percent,
    count(*) over (partition by a.class_id, a.student_id, a.test_id) as attempts
  from public.test_attempts a join public.tests t on t.id = a.test_id
  where a.submitted_at is not null
  order by a.class_id, a.student_id, a.test_id,
    case when t.kind in ('pre', 'post') then 0 else a.score * 1.0 / greatest(a.max_score, 1) end desc, a.submitted_at desc;
revoke all on public.test_results from public, anon, authenticated;

-- The tests, with what the person who asks has done in the current class.
create or replace function public.test_list()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'kind', t.kind, 'topic', t.topic_number, 'title', t.title,
    'questions', (select count(*) from public.test_questions q where q.question_set = t.question_set and q.is_active),
    'open', exists (select 1 from public.test_attempts a where a.test_id = t.id and a.student_id = auth.uid()
      and a.class_id is not distinct from m.class and a.submitted_at is null),
    'again', coalesce(r.reopened, false),
    'result', case when r.test_id is not null then jsonb_build_object('score', r.score, 'max', r.max_score, 'percent', r.percent,
      'parts', r.parts, 'attempts', r.attempts, 'at', r.submitted_at) end
  ) order by t.position), '[]')
  from public.tests t
  cross join (select public.my_class() as class) m
  left join public.test_results r on r.test_id = t.id and r.student_id = auth.uid() and r.class_id is not distinct from m.class
  where t.is_active;
$$;

-- Starts a test, or goes on with the one that is open. Returns the questions without the answers.
create or replace function public.start_test(p_test text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_class uuid := public.my_class();
  v_attempt uuid;
  v_last boolean;
  t record;
begin
  select p.role into v_role from public.profiles p where p.id = v_user;
  if v_role is null then
    raise exception 'Please log in first.';
  end if;
  if v_role = 'student' and v_class is null then
    raise exception 'You need to be enrolled in a class before taking a test.';
  end if;
  select * into t from public.tests x where x.id = p_test and x.is_active;
  if not found or not exists (select 1 from public.test_questions q where q.question_set = t.question_set and q.is_active) then
    raise exception 'This test is not available yet.';
  end if;

  -- Stops a double click from creating two attempts.
  perform pg_advisory_xact_lock(hashtextextended('test' || v_user::text || p_test, 0));
  select a.id into v_attempt from public.test_attempts a
  where a.student_id = v_user and a.test_id = p_test and a.class_id is not distinct from v_class and a.submitted_at is null
  order by a.started_at desc limit 1;

  if v_attempt is null then
    -- Lecturers and admins only try the tests, so they can always open them.
    if v_role = 'student' and t.kind in ('pre', 'post') then
      if t.kind = 'post' and not exists (select 1 from public.test_attempts a
        where a.student_id = v_user and a.test_id = 'pre' and a.class_id = v_class and a.submitted_at is not null) then
        raise exception 'Take the Pre-Test first.';
      end if;
      select a.reopened into v_last from public.test_attempts a
      where a.student_id = v_user and a.test_id = p_test and a.class_id = v_class
      order by a.submitted_at desc limit 1;
      if v_last is false then
        raise exception 'You have already taken this test. Ask your lecturer to open it again.';
      end if;
    end if;
    insert into public.test_attempts (test_id, student_id, class_id, attempt_number)
    select p_test, v_user, v_class, coalesce(max(a.attempt_number), 0) + 1
    from public.test_attempts a where a.student_id = v_user and a.test_id = p_test and a.class_id is not distinct from v_class
    returning id into v_attempt;
  end if;

  return jsonb_build_object('attempt', v_attempt, 'questions', (
    select jsonb_agg(jsonb_build_object('id', q.id, 'topic', q.topic_number, 'question_text', q.question_text, 'options', q.options) order by q.question_number)
    from public.test_questions q where q.question_set = t.question_set and q.is_active));
end;
$$;

-- Marks a test. p_answers: { "<question id>": { "option": "A" } }.
-- The right answers come back only for the tests that can be taken again.
create or replace function public.submit_test(p_attempt uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a record;
  v_score integer;
  v_max integer;
  v_parts jsonb;
  v_questions jsonb;
  v_xp integer;
begin
  select x.*, t.kind, t.title, t.question_set into a
  from public.test_attempts x join public.tests t on t.id = x.test_id
  where x.id = p_attempt and x.student_id = auth.uid() for update of x;
  if not found then
    raise exception 'This test was not found.';
  end if;
  if a.submitted_at is not null then
    raise exception 'This test has already been submitted.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 50000 then
    raise exception 'The answers could not be read.';
  end if;

  with marked as (
    select q.id, q.topic_number, q.correct_option, q.why, coalesce(p_answers -> q.id::text ->> 'option' = q.correct_option, false) as good
    from public.test_questions q where q.question_set = a.question_set and q.is_active
  )
  select count(*) filter (where m.good), count(*),
    (select jsonb_object_agg(p.topic_number, jsonb_build_object('score', p.score, 'max', p.most))
      from (select n.topic_number, count(*) filter (where n.good) as score, count(*) as most from marked n group by n.topic_number) p),
    jsonb_object_agg(m.id, jsonb_build_object('is_correct', m.good, 'correct_answer', jsonb_build_object('option', m.correct_option), 'explanation', m.why))
  into v_score, v_max, v_parts, v_questions
  from marked m;

  update public.test_attempts x set submitted_at = now(), score = v_score, max_score = v_max, parts = v_parts, answers = p_answers
  where x.id = p_attempt;

  -- The pre-test gives XP for finishing it. The others give 2 XP for every right answer, only for what is better than before.
  if a.class_id is not null then
    select case when a.kind = 'pre' then 20 else v_score * 2 end - coalesce(sum(x.xp_earned), 0) into v_xp
    from public.xp_transactions x
    where x.student_id = a.student_id and starts_with(x.event_key, 'test:' || a.test_id || ':' || a.student_id || ':');
    if v_xp > 0 then
      insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
      values (a.student_id, a.class_id, 'bonus', 'test:' || a.test_id || ':' || a.student_id || ':' || p_attempt, v_xp, a.title)
      on conflict (event_key) do nothing;
      perform public.award_student_rewards(a.student_id);
    end if;
  end if;

  return jsonb_build_object('score', v_score, 'max', v_max, 'parts', v_parts,
    'percent', case when v_max > 0 then round(v_score * 100.0 / v_max) else 0 end,
    'questions', case when a.kind in ('chapter', 'all') then v_questions end);
end;
$$;

-- A lecturer lets a student take the pre-test or the post-test once more, for example after the internet was gone.
create or replace function public.allow_test_again(p_test text, p_student uuid, p_class uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_report_class(p_class);
  update public.test_attempts a set reopened = true
  where a.id = (select b.id from public.test_attempts b join public.tests t on t.id = b.test_id and t.kind in ('pre', 'post')
    where b.test_id = p_test and b.student_id = p_student and b.class_id = p_class and b.submitted_at is not null
    order by b.submitted_at desc limit 1);
  if not found then
    raise exception 'This student has not taken this test yet.';
  end if;
end;
$$;

revoke all on function public.test_list(), public.start_test(text), public.submit_test(uuid, jsonb),
  public.allow_test_again(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.test_list(), public.start_test(text), public.submit_test(uuid, jsonb),
  public.allow_test_again(text, uuid, uuid) to authenticated;

-- ------------------------------------------------------------------ the Content Manager

-- Changes one text in a function that is installed. A function that was changed before is left alone.
create or replace function pg_temp.change_function(p_name text, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  v_oid oid;
  v_text text;
begin
  p_new := replace(p_new, E'\r', '');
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
begin
  perform pg_temp.change_function('content_kind', $x$    ('class_game', 'class_games',$x$,
    $x$    ('test_question', 'test_questions', 't.id::text', 'question_set', 'question_number', 't.question_number',
      array['topic_number', 'question_text', 'options', 'correct_option', 'why', 'is_active'], '0', '0', 'test_question'),
    ('class_game', 'class_games',$x$);
  perform pg_temp.change_function('content_overview', $x$'sim', 'class_game']$x$, $x$'sim', 'class_game', 'test_question']$x$);
  perform pg_temp.change_function('content_order', $x$'lab_task', 'sim_task')$x$, $x$'lab_task', 'sim_task', 'test_question')$x$);
end;
$$;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'The tests are ready' as result;
