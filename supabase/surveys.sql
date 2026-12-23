-- Research surveys: one before (pre) and one after (post) every chapter. The admin writes the questions.
-- Run syllabus.sql and xp_badges.sql first. Safe to run more than once: questions and answers are kept.
-- An open survey is a step of the chapter, for every student. Taking part in the study is a free choice:
-- of a student who says no, only "done" is saved. "No" later on deletes the answers.
-- The admin sees a participant code (P001), never a name. The functions below are the only way in.
begin;

do $$
begin
  if to_regclass('public.subtopic_progress') is null then
    raise exception 'Please run the syllabus SQL file first, then run this file again.';
  end if;
end;
$$;

-- The study: one row. Without a consent text, the website shows its own.
create table if not exists public.survey_study (
  id boolean primary key default true check (id),
  title text check (char_length(title) <= 150),
  consent text check (char_length(consent) <= 4000)
);
insert into public.survey_study default values on conflict do nothing;

-- The chapters with an open survey.
create table if not exists public.survey_chapters (
  topic_id uuid primary key references public.topics (id) on delete cascade,
  is_open boolean not null default false
);

-- options: the choices of a 'choice' question. correct: the number of the right one, for a knowledge question.
create table if not exists public.survey_questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics (id) on delete cascade,
  position integer not null,
  phase text not null check (phase in ('both', 'pre', 'post')),
  kind text not null check (kind in ('likert', 'choice', 'text')),
  section text not null default '' check (char_length(section) <= 150),
  question text not null check (char_length(btrim(question)) between 1 and 1000),
  options jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  correct integer,
  is_active boolean not null default true
);
create index if not exists survey_questions_topic on public.survey_questions (topic_id, position);

-- Who takes part. number is the participant code.
create table if not exists public.survey_participants (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  number integer generated always as identity unique,
  agreed boolean not null,
  decided_at timestamptz not null default now()
);

-- answers: { question id: 1 to 5, the number of a choice, or a text }
-- Empty answers: the student does not take part in the study, and has only finished this step.
-- late: a pre-survey of a student who had already started the chapter.
create table if not exists public.survey_responses (
  student_id uuid not null references public.survey_participants (student_id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  phase text not null check (phase in ('pre', 'post')),
  class_name text,
  late boolean not null default false,
  answers jsonb not null,
  submitted_at timestamptz not null default now(),
  primary key (student_id, topic_id, phase)
);

alter table public.survey_study enable row level security;
alter table public.survey_chapters enable row level security;
alter table public.survey_questions enable row level security;
alter table public.survey_participants enable row level security;
alter table public.survey_responses enable row level security;
revoke all on public.survey_study, public.survey_chapters, public.survey_questions, public.survey_participants,
  public.survey_responses from anon, authenticated;

-- ------------------------------------------------------------------ students

-- The open surveys, for the learning path. Only students take part.
create or replace function public.my_surveys()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'agreed', (select p.agreed from public.survey_participants p where p.student_id = auth.uid()),
    'surveys', coalesce((
      select jsonb_agg(jsonb_build_object('topic_number', t.topic_number, 'phase', f.phase, 'questions', q.count,
        'done', exists (select 1 from public.survey_responses r
          where r.student_id = auth.uid() and r.topic_id = t.id and r.phase = f.phase)))
      from public.survey_chapters c
      join public.topics t on t.id = c.topic_id
      cross join (values ('pre'), ('post')) as f (phase)
      cross join lateral (
        select count(*) from public.survey_questions s
        where s.topic_id = t.id and s.is_active and s.phase in ('both', f.phase)
      ) q
      where c.is_open and q.count > 0
        and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
    ), '[]'));
$$;

-- One survey, without the right answers. Null when it is not open.
create or replace function public.get_survey(p_topic_number integer, p_phase text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'topic', t.title,
    'title', s.title,
    'consent', s.consent,
    'agreed', (select p.agreed from public.survey_participants p where p.student_id = auth.uid()),
    'done', exists (select 1 from public.survey_responses r
      where r.student_id = auth.uid() and r.topic_id = t.id and r.phase = p_phase),
    'questions', (
      select jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'section', q.section, 'question', q.question, 'options', q.options)
        order by q.position, q.id)
      from public.survey_questions q where q.topic_id = t.id and q.is_active and q.phase in ('both', p_phase)))
  from public.survey_chapters c
  join public.topics t on t.id = c.topic_id
  cross join public.survey_study s
  where t.topic_number = p_topic_number and c.is_open and p_phase in ('pre', 'post')
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student');
$$;

-- Yes or no to the study. No deletes every answer that the student gave, but the steps stay done.
create or replace function public.join_survey(p_agree boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_agree is null or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student') then
    raise exception 'Only students can take part in the survey.';
  end if;
  insert into public.survey_participants as s (student_id, agreed) values (auth.uid(), p_agree)
  on conflict (student_id) do update set agreed = excluded.agreed, decided_at = now()
    where s.agreed <> excluded.agreed;
  if not p_agree then
    update public.survey_responses r set answers = '{}', class_name = null, late = false where r.student_id = auth.uid();
  end if;
end;
$$;

-- Hands in one survey. Every question needs an answer, but texts may stay empty.
create or replace function public.submit_survey(p_topic_number integer, p_phase text, p_answers jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_agreed boolean;
  v_topic uuid;
  v_question public.survey_questions;
  v_answer jsonb;
  v_most integer;
  v_clean jsonb := '{}';
begin
  -- The lock makes a withdrawal and a submit at the same moment wait for each other.
  select p.agreed into v_agreed from public.survey_participants p where p.student_id = v_student for update;
  if not found then
    raise exception 'Please say first if you take part in the research.';
  end if;
  select t.id into v_topic from public.topics t join public.survey_chapters c on c.topic_id = t.id
  where t.topic_number = p_topic_number and c.is_open;
  if v_topic is null or p_phase is null or p_phase not in ('pre', 'post') then
    raise exception 'This survey is closed.';
  end if;

  for v_question in
    select * from public.survey_questions q
    where q.topic_id = v_topic and q.is_active and q.phase in ('both', p_phase) order by q.position, q.id
  loop
    v_answer := p_answers -> v_question.id::text;
    if v_question.kind = 'text' then
      if jsonb_typeof(v_answer) = 'string' and btrim(v_answer #>> '{}') <> '' then
        v_clean := v_clean || jsonb_build_object(v_question.id, left(btrim(v_answer #>> '{}'), 2000));
      end if;
    else
      v_most := case v_question.kind when 'likert' then 5 else jsonb_array_length(v_question.options) end;
      if v_answer is null or jsonb_typeof(v_answer) <> 'number' or (v_answer #>> '{}') !~ '^[0-9]{1,2}$'
        or (v_answer #>> '{}')::integer not between 1 and v_most then
        raise exception 'Please answer every question. If you did, refresh the page: the survey has changed.';
      end if;
      v_clean := v_clean || jsonb_build_object(v_question.id, v_answer);
    end if;
  end loop;

  if not v_agreed then
    insert into public.survey_responses (student_id, topic_id, phase, answers) values (v_student, v_topic, p_phase, '{}')
    on conflict do nothing;
    return;
  end if;

  insert into public.survey_responses (student_id, topic_id, phase, class_name, late, answers)
  values (v_student, v_topic, p_phase,
    (select string_agg(c.class_name, ', ' order by c.class_name) from public.student_enrolments e
      join public.classes c on c.id = e.class_id where e.student_id = v_student),
    p_phase = 'pre' and (
      exists (select 1 from public.subtopic_progress s where s.student_id = v_student and s.topic_id = v_topic)
      or exists (select 1 from public.learning_progress l where l.student_id = v_student and l.topic_id = v_topic and l.notes_completed)
      or exists (select 1 from public.quiz_attempts a where a.student_id = v_student and a.topic_id = v_topic)),
    v_clean)
  on conflict do nothing; -- a second click
end;
$$;

-- ------------------------------------------------------------------ the admin

create or replace function public.survey_check_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Only an admin can manage the surveys.';
  end if;
end;
$$;

-- Everything about the surveys, with the questions and the answers of one chapter.
create or replace function public.survey_admin(p_topic_number integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  return jsonb_build_object(
    'study', (select jsonb_build_object('title', s.title, 'consent', s.consent) from public.survey_study s),
    'agreed', (select count(*) from public.survey_participants p where p.agreed),
    'declined', (select count(*) from public.survey_participants p where not p.agreed),
    'chapters', (
      select coalesce(jsonb_agg(jsonb_build_object('topic_number', t.topic_number, 'title', t.title,
        'is_open', coalesce((select c.is_open from public.survey_chapters c where c.topic_id = t.id), false),
        'questions', (select count(*) from public.survey_questions q where q.topic_id = t.id and q.is_active)
      ) order by t.topic_number), '[]')
      from public.topics t where t.is_active),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'phase', q.phase, 'kind', q.kind, 'section', q.section,
        'question', q.question, 'options', q.options, 'correct', q.correct, 'is_active', q.is_active,
        'answered', exists (select 1 from public.survey_responses r where r.topic_id = t.id and r.answers ? q.id::text)
      ) order by q.position, q.id), '[]')
      from public.survey_questions q join public.topics t on t.id = q.topic_id where t.topic_number = p_topic_number),
    'responses', (
      select coalesce(jsonb_agg(jsonb_build_object('code', 'P' || lpad(p.number::text, greatest(3, length(p.number::text)), '0'), 'phase', r.phase,
        'class_name', r.class_name, 'late', r.late, 'answers', r.answers, 'submitted_at', r.submitted_at) order by p.number), '[]')
      from public.survey_responses r
      join public.survey_participants p on p.student_id = r.student_id
      join public.topics t on t.id = r.topic_id
      where t.topic_number = p_topic_number and p.agreed and r.answers <> '{}'));
end;
$$;

create or replace function public.survey_save_study(p_title text, p_consent text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  update public.survey_study set title = nullif(btrim(p_title), ''), consent = nullif(btrim(p_consent), '') where id;
end;
$$;

create or replace function public.survey_open(p_topic_number integer, p_open boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  if p_open and not exists (select 1 from public.survey_questions q join public.topics t on t.id = q.topic_id
    where t.topic_number = p_topic_number and q.is_active) then
    raise exception 'Add at least one question before you open the survey.';
  end if;
  insert into public.survey_chapters (topic_id, is_open)
  select t.id, p_open from public.topics t where t.topic_number = p_topic_number
  on conflict (topic_id) do update set is_open = excluded.is_open;
end;
$$;

-- A new question (p_id is null) or a change. After the first answer, the type, the choices and the
-- time of a question stay as they are, because the answers would get another meaning.
create or replace function public.survey_save_question(p_id uuid, p_topic_number integer, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topic uuid;
  v_old public.survey_questions;
  v_kind text := p_data ->> 'kind';
  v_options jsonb := '[]';
  v_correct integer;
begin
  perform public.survey_check_admin();
  select t.id into v_topic from public.topics t where t.topic_number = p_topic_number;
  if v_topic is null then raise exception 'This chapter was not found.'; end if;
  if btrim(coalesce(p_data ->> 'question', '')) = '' then raise exception 'Write the question first.'; end if;

  if v_kind = 'choice' then
    select coalesce(jsonb_agg(btrim(o.text) order by o.nr), '[]') into v_options
    from jsonb_array_elements_text(p_data -> 'options') with ordinality as o (text, nr);
    if jsonb_array_length(v_options) not between 2 and 10
      or exists (select 1 from jsonb_array_elements_text(v_options) o where o = '' or char_length(o) > 300) then
      raise exception 'Give 2 to 10 choices, and leave none of them empty.';
    end if;
    v_correct := nullif(p_data ->> 'correct', '')::integer;
    if v_correct not between 1 and jsonb_array_length(v_options) then raise exception 'The right answer is not one of the choices.'; end if;
  end if;

  if p_id is null then
    insert into public.survey_questions (topic_id, position, phase, kind, section, question, options, correct)
    values (v_topic, (select coalesce(max(q.position), 0) + 1 from public.survey_questions q where q.topic_id = v_topic),
      p_data ->> 'phase', v_kind, btrim(coalesce(p_data ->> 'section', '')), btrim(p_data ->> 'question'), v_options, v_correct);
    return;
  end if;

  select * into v_old from public.survey_questions q where q.id = p_id and q.topic_id = v_topic for update;
  if not found then raise exception 'This question was not found.'; end if;
  if (v_old.kind <> v_kind or v_old.phase <> p_data ->> 'phase' or jsonb_array_length(v_old.options) <> jsonb_array_length(v_options))
    and exists (select 1 from public.survey_responses r where r.topic_id = v_topic and r.answers ? p_id::text) then
    raise exception 'Students have answered this question. You can still correct its words, but not its type, its time or the number of choices.';
  end if;
  update public.survey_questions set phase = p_data ->> 'phase', kind = v_kind, section = btrim(coalesce(p_data ->> 'section', '')),
    question = btrim(p_data ->> 'question'), options = v_options, correct = v_correct
  where id = p_id;
end;
$$;

-- Deletes a question. One with answers is only hidden, so that the answers are not lost.
create or replace function public.survey_remove_question(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  if exists (select 1 from public.survey_questions q join public.survey_responses r on r.topic_id = q.topic_id
    where q.id = p_id and r.answers ? p_id::text) then
    update public.survey_questions set is_active = false where id = p_id;
  else
    delete from public.survey_questions where id = p_id;
  end if;
end;
$$;

create or replace function public.survey_show_question(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  update public.survey_questions set is_active = true where id = p_id;
end;
$$;

-- p_ids: every question of the chapter in its new order.
create or replace function public.survey_order(p_topic_number integer, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  update public.survey_questions q set position = o.nr
  from unnest(p_ids) with ordinality as o (id, nr), public.topics t
  where q.id = o.id and q.topic_id = t.id and t.topic_number = p_topic_number;
end;
$$;

-- Adds the questions of another chapter below the questions of this one.
create or replace function public.survey_copy(p_from integer, p_to integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.survey_check_admin();
  if p_from = p_to then raise exception 'Choose another chapter.'; end if;
  insert into public.survey_questions (topic_id, position, phase, kind, section, question, options, correct)
  select g.id, coalesce((select max(m.position) from public.survey_questions m where m.topic_id = g.id), 0)
      + row_number() over (order by q.position, q.id), q.phase, q.kind, q.section, q.question, q.options, q.correct
  from public.survey_questions q join public.topics f on f.id = q.topic_id, public.topics g
  where f.topic_number = p_from and g.topic_number = p_to and q.is_active;
end;
$$;

revoke all on function public.survey_check_admin() from public, anon, authenticated;
revoke all on function public.my_surveys(), public.get_survey(integer, text), public.join_survey(boolean),
  public.submit_survey(integer, text, jsonb), public.survey_admin(integer), public.survey_save_study(text, text),
  public.survey_open(integer, boolean), public.survey_save_question(uuid, integer, jsonb), public.survey_remove_question(uuid),
  public.survey_show_question(uuid), public.survey_order(integer, uuid[]), public.survey_copy(integer, integer) from public, anon;
grant execute on function public.my_surveys(), public.get_survey(integer, text), public.join_survey(boolean),
  public.submit_survey(integer, text, jsonb), public.survey_admin(integer), public.survey_save_study(text, text),
  public.survey_open(integer, boolean), public.survey_save_question(uuid, integer, jsonb), public.survey_remove_question(uuid),
  public.survey_show_question(uuid), public.survey_order(integer, uuid[]), public.survey_copy(integer, integer) to authenticated;

commit;

select 'Surveys are ready' as result, (select count(*) from public.survey_questions) as questions,
  (select count(*) from public.survey_responses where answers <> '{}') as answers;
