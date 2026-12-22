-- Tool Simulator: practice copies of Wireshark, Nmap, FTK Imager and Autopsy.
-- Every lab is closed until a lecturer or admin opens it for a class.
-- Run supabase/xp_badges.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

create table if not exists public.sim_labs (
  id text primary key,
  tool text not null check (tool in ('wireshark', 'nmap', 'ftk', 'autopsy')),
  mode text not null check (mode in ('easy', 'intermediate', 'hard')),
  lab_number integer not null,
  title text not null,
  tagline text not null,
  story text not null,
  picture text not null,
  minutes integer not null,
  xp_reward integer not null check (xp_reward > 0),
  world jsonb not null,           -- the pretend network, packets or disk of the lab
  is_active boolean not null default true
);

-- check_keys: parts of the student's work that are sent as the answer; null means a typed answer.
-- answer: {"text": ["accepted", ...]} or {"state": {"<check key>": "<value>"}}
create table if not exists public.sim_tasks (
  lab_id text not null references public.sim_labs (id) on delete cascade,
  task_number integer not null,
  title text not null,
  instruction text not null,
  hint text not null,
  check_keys text[],
  answer jsonb not null,
  why text not null,              -- shown after the right answer
  primary key (lab_id, task_number)
);

-- A row means that the lab is open for the class. After due_at the work counts as late.
create table if not exists public.sim_access (
  class_id uuid not null references public.classes (id) on delete cascade,
  lab_id text not null references public.sim_labs (id) on delete cascade,
  opened_by uuid references public.profiles (id) on delete set null,
  opened_at timestamptz not null default now(),
  due_at timestamptz,
  primary key (class_id, lab_id)
);

create table if not exists public.sim_answers (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lab_id text not null,
  task_number integer not null,
  given text,
  feedback text not null,
  answered_at timestamptz not null default now(),
  primary key (student_id, lab_id, task_number),
  foreign key (lab_id, task_number) references public.sim_tasks (lab_id, task_number) on delete cascade
);

create table if not exists public.sim_completions (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lab_id text not null references public.sim_labs (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lab_id)
);

alter table public.sim_labs enable row level security;
alter table public.sim_tasks enable row level security;
alter table public.sim_access enable row level security;
alter table public.sim_answers enable row level security;
alter table public.sim_completions enable row level security;

create or replace function public.is_sim_host()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'lecturer'));
$$;

-- An admin manages every active class, a lecturer only their own.
create or replace function public.can_manage_sim_class(p_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class and c.is_active and (
      exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
      or exists (
        select 1 from public.lecturer_classes lc
        join public.profiles p on p.id = lc.lecturer_id and p.role = 'lecturer'
        where lc.class_id = c.id and lc.lecturer_id = auth.uid()
      )
    )
  );
$$;

-- The labs that are open for the student who is logged in, with the last due time of their classes.
create or replace function public.my_open_sims()
returns table (lab_id text, due_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.lab_id, case when bool_or(a.due_at is null) then null else max(a.due_at) end
  from public.sim_access a
  join public.student_enrolments e on e.class_id = a.class_id and e.student_id = auth.uid()
  join public.classes c on c.id = a.class_id and c.is_active
  join public.sim_labs l on l.id = a.lab_id and l.is_active
  group by a.lab_id;
$$;

revoke all on public.sim_labs, public.sim_tasks, public.sim_access, public.sim_answers, public.sim_completions
  from anon, authenticated;
grant select on public.sim_labs, public.sim_access, public.sim_answers to authenticated;
-- answer and why are left out, so students cannot read the answers.
grant select (lab_id, task_number, title, instruction, hint, check_keys) on public.sim_tasks to authenticated;

drop policy if exists "Read open simulator labs" on public.sim_labs;
create policy "Read open simulator labs" on public.sim_labs for select to authenticated
  using (is_active and ((select public.is_sim_host()) or id in (select o.lab_id from public.my_open_sims() o)));

drop policy if exists "Read tasks of open simulator labs" on public.sim_tasks;
create policy "Read tasks of open simulator labs" on public.sim_tasks for select to authenticated
  using ((select public.is_sim_host()) or lab_id in (select o.lab_id from public.my_open_sims() o));

drop policy if exists "Hosts read simulator access" on public.sim_access;
create policy "Hosts read simulator access" on public.sim_access for select to authenticated
  using (public.can_manage_sim_class(class_id));

drop policy if exists "Students read own simulator answers" on public.sim_answers;
create policy "Students read own simulator answers" on public.sim_answers for select to authenticated
  using (student_id = (select auth.uid()));

-- Opens or closes labs for one class. Opening an open lab again changes its due time.
create or replace function public.set_sim_access(p_class uuid, p_labs text[], p_open boolean, p_due timestamptz default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_sim_class(p_class) then
    raise exception 'Please choose one of your classes.';
  end if;
  if not coalesce(p_open, false) then
    delete from public.sim_access a where a.class_id = p_class and a.lab_id = any (p_labs);
    return;
  end if;
  if p_due < now() then
    raise exception 'The due time must be in the future.';
  end if;
  insert into public.sim_access (class_id, lab_id, opened_by, due_at)
  select p_class, l.id, auth.uid(), p_due from public.sim_labs l where l.id = any (p_labs) and l.is_active
  on conflict (class_id, lab_id) do update set opened_by = excluded.opened_by, due_at = excluded.due_at;
end;
$$;

-- The answers of a lab, for lecturers and admins only.
create or replace function public.sim_answer_key(p_lab text)
returns table (task_number integer, answer jsonb, why text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_sim_host() then
    raise exception 'Only lecturers and admins can see the answers.';
  end if;
  return query
    select t.task_number, t.answer, t.why from public.sim_tasks t where t.lab_id = p_lab order by t.task_number;
end;
$$;

-- What each student of a class has done in the labs of one tool.
create or replace function public.sim_class_progress(p_class uuid, p_tool text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_sim_class(p_class) then
    raise exception 'Please choose one of your classes.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.full_name, 'number', p.user_id_number,
      'labs', (
        select coalesce(jsonb_object_agg(d.lab_id, jsonb_build_object('solved', d.solved, 'completed_at', d.completed_at)), '{}'::jsonb)
        from (
          select a.lab_id, count(*) as solved,
            (select k.completed_at from public.sim_completions k where k.student_id = p.id and k.lab_id = a.lab_id) as completed_at
          from public.sim_answers a
          join public.sim_labs l on l.id = a.lab_id and l.tool = p_tool
          where a.student_id = p.id
          group by a.lab_id
        ) d
      )
    ) order by p.full_name), '[]'::jsonb)
    from public.student_enrolments e
    join public.profiles p on p.id = e.student_id and p.role = 'student'
    where e.class_id = p_class
  );
end;
$$;

-- Checks one task. p_answer is {"text": "..."} or {"state": {...}}.
-- The last right answer completes the lab and gives its XP once.
create or replace function public.answer_sim_task(p_lab text, p_task integer, p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_lab public.sim_labs;
  v_task public.sim_tasks;
  v_class uuid;
  v_text text;
  v_correct boolean;
  v_completed boolean;
begin
  if not exists (select 1 from public.profiles p where p.id = v_student and p.role = 'student') then
    raise exception 'Only students can answer the tasks.';
  end if;

  select a.class_id into v_class
  from public.sim_access a
  join public.student_enrolments e on e.class_id = a.class_id and e.student_id = v_student
  join public.classes c on c.id = a.class_id and c.is_active
  where a.lab_id = p_lab
  order by e.enrolled_at desc nulls last
  limit 1;
  if v_class is null then
    raise exception 'Your lecturer has not opened this lab for your class.';
  end if;

  select l.* into v_lab from public.sim_labs l where l.id = p_lab and l.is_active;
  select t.* into v_task from public.sim_tasks t where t.lab_id = v_lab.id and t.task_number = p_task;
  if v_task.lab_id is null then
    raise exception 'This task is not available.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('sim' || v_student::text, 0));

  if exists (
    select 1 from public.sim_tasks t
    where t.lab_id = v_lab.id and t.task_number < p_task
      and not exists (
        select 1 from public.sim_answers a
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

  insert into public.sim_answers (student_id, lab_id, task_number, given, feedback)
  values (v_student, v_lab.id, p_task, left(v_text, 100), v_task.why)
  on conflict (student_id, lab_id, task_number) do nothing;

  v_completed := not exists (
    select 1 from public.sim_tasks t
    where t.lab_id = v_lab.id
      and not exists (
        select 1 from public.sim_answers a
        where a.student_id = v_student and a.lab_id = t.lab_id and a.task_number = t.task_number
      )
  );
  if v_completed then
    insert into public.sim_completions (student_id, lab_id)
    values (v_student, v_lab.id) on conflict do nothing;
    insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
    values (v_student, v_class, 'bonus', 'sim:' || v_lab.id || ':' || v_student, v_lab.xp_reward,
      'Completed simulator lab: ' || v_lab.title)
    on conflict (event_key) do nothing;
    perform public.award_student_rewards(v_student);
  end if;

  return jsonb_build_object('is_correct', true, 'feedback', v_task.why, 'completed', v_completed);
end;
$$;

revoke all on function
  public.is_sim_host(), public.can_manage_sim_class(uuid), public.my_open_sims(),
  public.set_sim_access(uuid, text[], boolean, timestamptz), public.sim_answer_key(text),
  public.sim_class_progress(uuid, text), public.answer_sim_task(text, integer, jsonb)
  from public, anon;
grant execute on function
  public.is_sim_host(), public.can_manage_sim_class(uuid), public.my_open_sims(),
  public.set_sim_access(uuid, text[], boolean, timestamptz), public.sim_answer_key(text),
  public.sim_class_progress(uuid, text), public.answer_sim_task(text, integer, jsonb)
  to authenticated;

commit;

-- Lets the website see the new tables and functions straight away.
notify pgrst, 'reload schema';
