-- Quiz Arena: students start and submit quizzes only through these functions,
-- so marks are always worked out in the database. Safe to run more than once.
begin;

alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_responses enable row level security;

revoke all on public.quiz_answer_keys, public.quiz_responses, public.quiz_attempts, public.quiz_questions
  from anon, authenticated;
grant select on public.quiz_attempts to authenticated;
-- "explanation" is left out because it can give the answer away.
grant select (id, topic_id, question_number, question_type, question_text, question_data,
              bloom_level, marks, question_order, is_active)
  on public.quiz_questions to authenticated;

-- Starts a new attempt, or returns the one still in progress.
create or replace function public.start_quiz(p_topic_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_class uuid;
  v_attempt uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = v_student and p.role = 'student') then
    raise exception 'Only students can take quizzes.';
  end if;
  if not exists (
    select 1 from public.quiz_questions q
    join public.topics t on t.id = q.topic_id
    join public.quiz_answer_keys k on k.question_id = q.id
    where q.topic_id = p_topic_id and q.is_active and t.is_active
  ) then
    raise exception 'This quiz is not available yet.';
  end if;

  -- Stops a double click from creating two attempts.
  perform pg_advisory_xact_lock(hashtextextended(v_student::text || p_topic_id::text, 0));

  select a.id into v_attempt
  from public.quiz_attempts a
  where a.student_id = v_student and a.topic_id = p_topic_id and a.status = 'in_progress'
  order by a.started_at desc
  limit 1;
  if v_attempt is not null then
    return v_attempt;
  end if;

  select e.class_id into v_class
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  where e.student_id = v_student and c.is_active
  order by e.enrolled_at desc nulls last
  limit 1;
  if v_class is null then
    raise exception 'You need to be enrolled in a class before taking a quiz.';
  end if;

  insert into public.quiz_attempts (student_id, class_id, topic_id, attempt_number, started_at, status)
  select v_student, v_class, p_topic_id, coalesce(max(a.attempt_number), 0) + 1, now(), 'in_progress'
  from public.quiz_attempts a
  where a.student_id = v_student and a.topic_id = p_topic_id
  returning id into v_attempt;
  return v_attempt;
end;
$$;

-- Marks an attempt and returns the score with correct answers and explanations.
-- p_answers looks like {"<question id>": <answer>}.
create or replace function public.submit_quiz(p_attempt_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topic uuid;
  v_status text;
  v_score numeric;
  v_max numeric;
  v_questions jsonb;
begin
  select a.topic_id, a.status into v_topic, v_status
  from public.quiz_attempts a
  where a.id = p_attempt_id and a.student_id = auth.uid()
  for update;
  if not found then
    raise exception 'Quiz attempt not found.';
  end if;
  if v_status <> 'in_progress' then
    raise exception 'This quiz has already been submitted.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 50000 then
    raise exception 'The answers could not be read.';
  end if;

  insert into public.quiz_responses (attempt_id, question_id, response_data, answered_at)
  select p_attempt_id, q.id, p_answers -> q.id::text, now()
  from public.quiz_questions q
  where q.topic_id = v_topic and q.is_active and p_answers ? q.id::text
  on conflict (attempt_id, question_id) do update set response_data = excluded.response_data;

  with marked as (
    select q.id, q.marks, k.correct_answer,
      k.marking_scheme ->> 'explanation' as explanation,
      coalesce(
        case when q.question_type = 'fill_blank' then
          exists (
            select 1 from jsonb_array_elements_text(k.correct_answer -> 'accepted') as accepted
            where lower(accepted) =
              lower(regexp_replace(btrim(p_answers -> q.id::text ->> 'text'), '\s+', ' ', 'g'))
          )
        else p_answers -> q.id::text = k.correct_answer end,
        false
      ) as is_correct
    from public.quiz_questions q
    join public.quiz_answer_keys k on k.question_id = q.id
    where q.topic_id = v_topic and q.is_active
  )
  select coalesce(sum(m.marks) filter (where m.is_correct), 0), sum(m.marks),
    jsonb_object_agg(m.id, jsonb_build_object(
      'is_correct', m.is_correct,
      'correct_answer', m.correct_answer,
      'explanation', m.explanation
    ))
  into v_score, v_max, v_questions
  from marked m;

  update public.quiz_attempts
  set status = 'graded', score = v_score, max_score = v_max, submitted_at = now()
  where id = p_attempt_id;

  return jsonb_build_object('score', v_score, 'max_score', v_max, 'questions', v_questions);
end;
$$;

revoke all on function public.start_quiz(uuid), public.submit_quiz(uuid, jsonb) from public, anon;
grant execute on function public.start_quiz(uuid), public.submit_quiz(uuid, jsonb) to authenticated;

commit;
