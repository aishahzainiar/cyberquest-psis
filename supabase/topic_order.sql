-- Learning order of every topic: read the notes, finish the mission, then take the quiz.
-- The website shows the locks; this file makes the database refuse a skipped step too.
-- A topic without notes or without a mission simply skips that step.
-- Run supabase/quiz.sql and supabase/missions.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regclass('public.mission_answers') is null then
    raise exception 'Please run supabase/missions.sql first, then run this file again.';
  end if;
end;
$$;

create or replace function public.check_topic_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topic uuid;
begin
  if tg_table_name = 'mission_answers' then
    select m.topic_id into v_topic
    from public.mission_steps s
    join public.missions m on m.id = s.mission_id
    where s.id = new.step_id;
  else
    v_topic := new.topic_id;
  end if;

  if exists (select 1 from public.learning_notes n where n.topic_id = v_topic)
    and not exists (
      select 1 from public.learning_progress p
      where p.student_id = new.student_id and p.topic_id = v_topic and p.notes_completed
    ) then
    raise exception 'Read all the notes of this topic first.';
  end if;

  if tg_table_name = 'quiz_attempts' and exists (
    select 1
    from public.missions m
    join public.mission_steps s on s.mission_id = m.id
    where m.topic_id = v_topic and m.is_active
      and not exists (
        select 1 from public.mission_answers a
        where a.student_id = new.student_id and a.step_id = s.id
      )
  ) then
    raise exception 'Finish the Cyber Mission of this topic first.';
  end if;

  return new;
end;
$$;

revoke all on function public.check_topic_order() from public, anon, authenticated;

drop trigger if exists check_topic_order on public.mission_answers;
create trigger check_topic_order before insert on public.mission_answers
  for each row execute function public.check_topic_order();

-- Only new attempts are checked. Old scores and a quiz in progress are kept.
drop trigger if exists check_topic_order on public.quiz_attempts;
create trigger check_topic_order before insert on public.quiz_attempts
  for each row execute function public.check_topic_order();

commit;
