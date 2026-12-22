-- Cyber Labs: safe practical activities with a simulated terminal, firewall, logs and ciphers.
-- Run supabase/xp_badges.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

create table if not exists public.cyber_labs (
  id text primary key,
  lab_number integer not null,
  topic_number integer not null,
  title text not null,
  tagline text not null,
  story text not null,
  level text not null check (level in ('Easy', 'Medium', 'Hard')),
  minutes integer not null,
  picture text not null,
  color text not null,
  xp_reward integer not null check (xp_reward > 0),
  world jsonb not null,           -- the files, computers, logs or messages of the lab
  is_active boolean not null default true
);

-- check_keys: parts of the workspace that are sent as the answer; null means a typed answer.
-- answer: {"text": ["accepted", ...]} or {"state": {"<check key>": "<value>"}}
create table if not exists public.cyber_lab_tasks (
  lab_id text not null references public.cyber_labs (id) on delete cascade,
  task_number integer not null,
  title text not null,
  instruction text not null,
  hint text not null,
  check_keys text[],
  answer jsonb not null,
  why text not null,              -- shown after the right answer
  primary key (lab_id, task_number)
);

-- One row for each task that a student has solved.
create table if not exists public.cyber_lab_answers (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lab_id text not null,
  task_number integer not null,
  given text,
  feedback text not null,
  answered_at timestamptz not null default now(),
  primary key (student_id, lab_id, task_number),
  foreign key (lab_id, task_number) references public.cyber_lab_tasks (lab_id, task_number) on delete cascade
);

create table if not exists public.cyber_lab_completions (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lab_id text not null references public.cyber_labs (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lab_id)
);

alter table public.cyber_labs enable row level security;
alter table public.cyber_lab_tasks enable row level security;
alter table public.cyber_lab_answers enable row level security;
alter table public.cyber_lab_completions enable row level security;

revoke all on public.cyber_labs, public.cyber_lab_tasks, public.cyber_lab_answers, public.cyber_lab_completions
  from anon, authenticated;
grant select on public.cyber_labs, public.cyber_lab_answers, public.cyber_lab_completions to authenticated;
-- answer and why are left out, so students cannot read the answers.
grant select (lab_id, task_number, title, instruction, hint, check_keys) on public.cyber_lab_tasks to authenticated;

drop policy if exists "Read active labs" on public.cyber_labs;
create policy "Read active labs" on public.cyber_labs for select to authenticated using (is_active);

drop policy if exists "Read tasks of active labs" on public.cyber_lab_tasks;
create policy "Read tasks of active labs" on public.cyber_lab_tasks for select to authenticated
  using (exists (select 1 from public.cyber_labs l where l.id = lab_id and l.is_active));

drop policy if exists "Students read own lab answers" on public.cyber_lab_answers;
create policy "Students read own lab answers" on public.cyber_lab_answers for select to authenticated
  using (student_id = (select auth.uid()));

drop policy if exists "Read own or own students lab completions" on public.cyber_lab_completions;
create policy "Read own or own students lab completions" on public.cyber_lab_completions
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1
      from public.student_enrolments se
      join public.lecturer_classes lc on lc.class_id = se.class_id
      where se.student_id = cyber_lab_completions.student_id and lc.lecturer_id = (select auth.uid())
    )
  );

-- Checks one task. p_answer is {"text": "..."} or {"state": {...}}.
-- The last right answer completes the lab and gives its XP once.
create or replace function public.answer_cyber_lab(p_lab text, p_task integer, p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_lab public.cyber_labs;
  v_task public.cyber_lab_tasks;
  v_class uuid;
  v_text text;
  v_correct boolean;
  v_completed boolean;
begin
  if not exists (select 1 from public.profiles p where p.id = v_student and p.role = 'student') then
    raise exception 'Only students can do the labs.';
  end if;

  select l.* into v_lab from public.cyber_labs l where l.id = p_lab and l.is_active;
  select t.* into v_task from public.cyber_lab_tasks t where t.lab_id = v_lab.id and t.task_number = p_task;
  if v_task.lab_id is null then
    raise exception 'This lab task is not available.';
  end if;

  select e.class_id into v_class
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  where e.student_id = v_student and c.is_active
  order by e.enrolled_at desc nulls last
  limit 1;
  if v_class is null then
    raise exception 'You need to be enrolled in a class before doing a lab.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('lab' || v_student::text, 0));

  if exists (
    select 1 from public.cyber_lab_tasks t
    where t.lab_id = v_lab.id and t.task_number < p_task
      and not exists (
        select 1 from public.cyber_lab_answers a
        where a.student_id = v_student and a.lab_id = t.lab_id and a.task_number = t.task_number
      )
  ) then
    raise exception 'Finish the earlier tasks first.';
  end if;

  if v_task.answer ? 'text' then
    v_text := regexp_replace(btrim(coalesce(p_answer ->> 'text', '')), '\s+', ' ', 'g');
    if v_text = '' then
      raise exception 'Please type your answer first.';
    end if;
    v_correct := v_task.answer -> 'text' ? lower(v_text);
  else
    v_correct := coalesce(p_answer -> 'state' @> (v_task.answer -> 'state'), false);
  end if;
  if not v_correct then
    return jsonb_build_object('is_correct', false, 'completed', false);
  end if;

  insert into public.cyber_lab_answers (student_id, lab_id, task_number, given, feedback)
  values (v_student, v_lab.id, p_task, left(v_text, 100), v_task.why)
  on conflict (student_id, lab_id, task_number) do nothing;

  v_completed := not exists (
    select 1 from public.cyber_lab_tasks t
    where t.lab_id = v_lab.id
      and not exists (
        select 1 from public.cyber_lab_answers a
        where a.student_id = v_student and a.lab_id = t.lab_id and a.task_number = t.task_number
      )
  );
  if v_completed then
    insert into public.cyber_lab_completions (student_id, lab_id)
    values (v_student, v_lab.id) on conflict do nothing;
    insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
    values (v_student, v_class, 'bonus', 'lab:' || v_lab.id || ':' || v_student, v_lab.xp_reward,
      'Completed lab: ' || v_lab.title)
    on conflict (event_key) do nothing;
    perform public.award_student_rewards(v_student);
  end if;

  return jsonb_build_object('is_correct', true, 'feedback', v_task.why, 'completed', v_completed);
end;
$$;

revoke all on function public.answer_cyber_lab(text, integer, jsonb) from public, anon;
grant execute on function public.answer_cyber_lab(text, integer, jsonb) to authenticated;

commit;

-- Lets the website see the new tables and functions straight away.
notify pgrst, 'reload schema';
