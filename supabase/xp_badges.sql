-- XP and badges. XP is given by the database, never by the browser:
--   * 50 XP the first time a topic's notes are completed
--   * up to 100 XP per topic quiz: the best score as a percentage. A better
--     score adds only the difference, so repeating a quiz cannot farm XP.
-- Existing progress and quiz scores are counted too. Safe to run more than once.
begin;

alter table public.xp_transactions enable row level security;
alter table public.achievements enable row level security;
alter table public.student_achievements enable row level security;

revoke all on public.xp_transactions, public.student_achievements from anon, authenticated;
grant select on public.xp_transactions, public.achievements, public.student_achievements to authenticated;

-- The six badges are added only if there are no badges yet.
insert into public.achievements (badge_code, badge_name, description, xp_requirement, badge_order, is_active)
select b.code, b.name, b.description, 0, b.position, true
from (values
  ('cyber_rookie',      'Cyber Rookie',      'Complete your first cybersecurity learning activity.', 1),
  ('threat_hunter',     'Threat Hunter',     'Complete the Methods of Security Attacks mission.', 2),
  ('security_defender', 'Security Defender', 'Complete the Countermeasure topic and mission.', 3),
  ('cyber_guardian',    'Cyber Guardian',    'Complete all five cybersecurity learning topics.', 4),
  ('cyber_expert',      'Cyber Expert',      'Achieve excellent results across all five topic quizzes.', 5),
  ('cyber_champion',    'Cyber Champion',    'Complete all five missions and all five topic quizzes.', 6)
) as b (code, name, description, position)
where not exists (select 1 from public.achievements);

-- Whether a student has met the condition of a badge. The six badges above are
-- matched by name. Any other badge needs an xp_requirement above 0.
create or replace function public.has_earned_badge(p_student uuid, p_name text, p_xp integer)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_xp integer;
  v_topics integer[];    -- active topics
  v_notes integer[];     -- topics with completed notes
  v_missions integer[];  -- topics with a completed mission
  v_quizzes integer[];   -- topics with a submitted quiz
  v_excellent integer[]; -- topics with a best quiz score of 80% or more
begin
  select coalesce(sum(x.xp_earned), 0) into v_xp
  from public.xp_transactions x where x.student_id = p_student;

  select
    coalesce(array_agg(t.topic_number), '{}'),
    coalesce(array_agg(t.topic_number) filter (where exists (
      select 1 from public.xp_transactions x where x.event_key = 'notes:' || p_student || ':' || t.id)), '{}'),
    coalesce(array_agg(t.topic_number) filter (where exists (
      select 1 from public.learning_progress lp
      where lp.student_id = p_student and lp.topic_id = t.id and lp.mission_completed)), '{}'),
    coalesce(array_agg(t.topic_number) filter (where quiz.best is not null), '{}'),
    coalesce(array_agg(t.topic_number) filter (where quiz.best >= 0.8), '{}')
  into v_topics, v_notes, v_missions, v_quizzes, v_excellent
  from public.topics t
  cross join lateral (
    select max(a.score / a.max_score) as best
    from public.quiz_attempts a
    where a.student_id = p_student and a.topic_id = t.id and a.status = 'graded' and a.max_score > 0
  ) quiz
  where t.is_active;

  return coalesce(case p_name
    when 'Cyber Rookie' then v_xp > 0 or v_quizzes <> '{}' or v_missions <> '{}'
    when 'Threat Hunter' then 2 = any (v_missions)
    when 'Security Defender' then 3 = any (v_notes) and 3 = any (v_missions)
    when 'Cyber Guardian' then v_topics <> '{}' and v_notes @> v_topics
    when 'Cyber Expert' then v_topics <> '{}' and v_excellent @> v_topics
    when 'Cyber Champion' then v_topics <> '{}' and v_missions @> v_topics and v_quizzes @> v_topics
    else p_xp > 0 and v_xp >= p_xp
  end, false);
end;
$$;

-- Gives a student any XP and badges they have earned but not yet received.
create or replace function public.award_student_rewards(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = p_student and p.role = 'student') then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('rewards' || p_student::text, 0));

  -- XP belongs to a class. Without one, notes XP waits until the student is enrolled.
  select e.class_id into v_class
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  where e.student_id = p_student and c.is_active
  order by e.enrolled_at desc nulls last
  limit 1;

  if v_class is not null then
    insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
    select p_student, v_class, 'smart_notes', 'notes:' || p_student || ':' || t.id, 50,
      'Completed notes: ' || t.title
    from public.learning_progress lp
    join public.topics t on t.id = lp.topic_id
    where lp.student_id = p_student and lp.notes_completed and t.is_active
      and exists (select 1 from public.learning_notes n where n.topic_id = t.id)
    on conflict (event_key) do nothing;
  end if;

  insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
  select p_student, best.class_id, 'quiz', best.key_start || best.id, best.xp - paid.xp,
    'Quiz score ' || best.xp || '%: ' || t.title
  from (
    select distinct on (a.topic_id) a.id, a.topic_id, a.class_id,
      round(100 * a.score / a.max_score)::integer as xp,
      'quiz:' || p_student || ':' || a.topic_id || ':' as key_start
    from public.quiz_attempts a
    where a.student_id = p_student and a.status = 'graded' and a.max_score > 0
    order by a.topic_id, a.score / a.max_score desc, a.submitted_at, a.id
  ) best
  join public.topics t on t.id = best.topic_id
  cross join lateral (
    select coalesce(sum(x.xp_earned), 0)::integer as xp
    from public.xp_transactions x
    where x.student_id = p_student and starts_with(x.event_key, best.key_start)
  ) paid
  where best.xp > paid.xp
  on conflict (event_key) do nothing;

  insert into public.student_achievements (student_id, achievement_id, unlocked_at)
  select p_student, a.id, now()
  from public.achievements a
  where a.is_active and public.has_earned_badge(p_student, a.badge_name, a.xp_requirement)
  on conflict (student_id, achievement_id) do nothing;
end;
$$;

create or replace function public.award_rewards_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.award_student_rewards(new.student_id);
  return null;
end;
$$;

revoke all on function public.award_student_rewards(uuid), public.award_rewards_trigger(),
  public.has_earned_badge(uuid, text, integer)
  from public, anon, authenticated;

drop trigger if exists award_rewards on public.learning_progress;
create trigger award_rewards after insert or update on public.learning_progress
  for each row when (new.notes_completed) execute function public.award_rewards_trigger();

drop trigger if exists award_rewards on public.quiz_attempts;
create trigger award_rewards after update on public.quiz_attempts
  for each row when (new.status = 'graded') execute function public.award_rewards_trigger();

drop trigger if exists award_rewards on public.student_enrolments;
create trigger award_rewards after insert on public.student_enrolments
  for each row execute function public.award_rewards_trigger();

-- Take back badges whose condition was not met. An earlier version of this file
-- unlocked every badge that had an xp_requirement of 0.
delete from public.student_achievements s
using public.achievements a
where a.id = s.achievement_id
  and not public.has_earned_badge(s.student_id, a.badge_name, a.xp_requirement);

-- Count what students have already done.
select public.award_student_rewards(p.id) from public.profiles p where p.role = 'student';

commit;

select a.badge_order, a.badge_name, count(s.id) as students_unlocked
from public.achievements a
left join public.student_achievements s on s.achievement_id = a.id
where a.is_active
group by a.id, a.badge_order, a.badge_name
order by a.badge_order;
