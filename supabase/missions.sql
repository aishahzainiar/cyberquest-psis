-- Cyber Missions: short stories where students choose what to do.
-- Run supabase/xp_badges.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

-- options: [{"id": "A", "text": "..."}]   feedback: {"A": "...", "B": "..."}
create table if not exists public.mission_steps (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  step_number integer not null,
  situation text not null,
  question text not null,
  options jsonb not null,
  correct_option text not null,
  feedback jsonb not null,
  unique (mission_id, step_number)
);

-- One row for each decision a student has got right.
create table if not exists public.mission_answers (
  student_id uuid not null references public.profiles (id) on delete cascade,
  step_id uuid not null references public.mission_steps (id) on delete cascade,
  option_id text not null,
  feedback text not null,
  answered_at timestamptz not null default now(),
  primary key (student_id, step_id)
);

alter table public.missions enable row level security;
alter table public.mission_steps enable row level security;
alter table public.mission_answers enable row level security;

revoke all on public.mission_steps, public.mission_answers from anon, authenticated;
grant select on public.missions, public.mission_answers to authenticated;
-- correct_option and feedback are left out, so students cannot read the answers.
grant select (id, mission_id, step_number, situation, question, options)
  on public.mission_steps to authenticated;

drop policy if exists "Read steps of active missions" on public.mission_steps;
create policy "Read steps of active missions" on public.mission_steps
  for select to authenticated
  using (exists (select 1 from public.missions m where m.id = mission_id and m.is_active));

drop policy if exists "Students read own mission answers" on public.mission_answers;
create policy "Students read own mission answers" on public.mission_answers
  for select to authenticated
  using (student_id = auth.uid());

-- Checks one decision. The last correct decision completes the mission and gives its XP.
create or replace function public.answer_mission_step(p_step_id uuid, p_option text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_step public.mission_steps;
  v_mission public.missions;
  v_class uuid;
  v_feedback text;
  v_completed boolean;
begin
  if not exists (select 1 from public.profiles p where p.id = v_student and p.role = 'student') then
    raise exception 'Only students can play missions.';
  end if;

  select s.* into v_step from public.mission_steps s where s.id = p_step_id;
  select m.* into v_mission from public.missions m where m.id = v_step.mission_id and m.is_active;
  if v_mission.id is null then
    raise exception 'This mission is not available.';
  end if;

  select e.class_id into v_class
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  where e.student_id = v_student and c.is_active
  order by e.enrolled_at desc nulls last
  limit 1;
  if v_class is null then
    raise exception 'You need to be enrolled in a class before playing a mission.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('mission' || v_student::text, 0));

  if exists (
    select 1 from public.mission_steps s
    where s.mission_id = v_mission.id and s.step_number < v_step.step_number
      and not exists (
        select 1 from public.mission_answers a where a.student_id = v_student and a.step_id = s.id
      )
  ) then
    raise exception 'Finish the earlier decisions first.';
  end if;

  v_feedback := v_step.feedback ->> p_option;
  if v_feedback is null then
    raise exception 'Please choose one of the options.';
  end if;
  if p_option <> v_step.correct_option then
    return jsonb_build_object('is_correct', false, 'feedback', v_feedback, 'completed', false);
  end if;

  insert into public.mission_answers (student_id, step_id, option_id, feedback)
  values (v_student, v_step.id, p_option, v_feedback)
  on conflict (student_id, step_id) do nothing;

  v_completed := not exists (
    select 1 from public.mission_steps s
    where s.mission_id = v_mission.id
      and not exists (
        select 1 from public.mission_answers a where a.student_id = v_student and a.step_id = s.id
      )
  );

  if v_completed then
    if v_mission.xp_reward > 0 then
      insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
      values (v_student, v_class, 'mission', 'mission:' || v_student || ':' || v_mission.id,
        v_mission.xp_reward, 'Completed mission: ' || v_mission.title)
      on conflict (event_key) do nothing;
    end if;

    insert into public.learning_progress (student_id, topic_id, notes_completed, mission_completed)
    values (v_student, v_mission.topic_id, false, true)
    on conflict (student_id, topic_id) do update set mission_completed = true;

    perform public.award_student_rewards(v_student);
  end if;

  return jsonb_build_object('is_correct', true, 'feedback', v_feedback, 'completed', v_completed);
end;
$$;

revoke all on function public.answer_mission_step(uuid, text) from public, anon;
grant execute on function public.answer_mission_step(uuid, text) to authenticated;

commit;
