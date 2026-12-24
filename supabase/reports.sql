-- Reports: the numbers of a class, of every student, of every lecturer, and of the pre- and post-surveys.
--   * A lecturer gets the reports of their own classes. An admin gets the reports of all classes.
--   * A lecturer sees the surveys as numbers of the whole class only, after five students have answered.
--     The answers of one student stay with the admin, as the students were promised.
--     So the activity log has no surveys in it.
--
-- Run class_sessions.sql and user_profile.sql first. Safe to run more than once: it only adds functions that read.
begin;

do $$
declare
  v_table text;
begin
  foreach v_table in array array['learning_progress', 'quiz_attempts', 'survey_responses', 'cyber_lab_completions',
    'sim_completions', 'cyber_game_scores', 'summit_scores', 'practice_answers'] loop
    if not exists (select 1 from pg_catalog.pg_attribute a
      where a.attrelid = to_regclass('public.' || v_table) and a.attname = 'class_id' and not a.attisdropped) then
      raise exception 'Please run the new supabase/class_sessions.sql first (% is not ready), then run this file again.', v_table;
    end if;
  end loop;
  if not exists (select 1 from pg_catalog.pg_attribute a
    where a.attrelid = 'public.profiles'::regclass and a.attname = 'gender' and not a.attisdropped) then
    raise exception 'Please run the new supabase/user_profile.sql first, then run this file again.';
  end if;
end;
$$;

-- Stops everybody except admins and the lecturers of this class.
create or replace function public.check_report_class(p_class uuid)
returns void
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
end;
$$;

-- The best finished attempt of every student for every quiz, in percent.
create or replace view public.report_quiz as
  select distinct on (a.class_id, a.student_id, a.topic_id) a.class_id, a.student_id, a.topic_id, a.score, a.max_score,
    case when a.max_score > 0 then round(a.score * 100.0 / a.max_score) else 0 end as percent,
    count(*) over (partition by a.class_id, a.student_id, a.topic_id) as attempts
  from public.quiz_attempts a
  where a.status = 'graded'
  order by a.class_id, a.student_id, a.topic_id, case when a.max_score > 0 then a.score * 1.0 / a.max_score else 0 end desc;
revoke all on public.report_quiz from public, anon, authenticated;

-- Everything that the students of one class have done in this class.
create or replace function public.class_report(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.check_report_class(p_class);
  return jsonb_build_object(
    'topics', (select coalesce(jsonb_agg(jsonb_build_object('number', t.topic_number, 'title', t.title) order by t.topic_number), '[]')
      from public.topics t where t.is_active),
    'labs', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'topic', l.topic_number, 'title', l.title) order by l.lab_number), '[]')
      from public.cyber_labs l where l.is_active),
    -- Only the simulator labs that are open for this class count.
    'sims', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'tool', l.tool, 'title', l.title) order by l.lab_number), '[]')
      from public.sim_labs l join public.sim_access a on a.lab_id = l.id and a.class_id = p_class where l.is_active),
    'levels', (select coalesce(jsonb_agg(x), '[]') from (
      select t.topic_number as topic, q.level, count(*) as total
      from public.practice_questions q join public.topics t on t.id = q.topic_id and t.is_active
      where q.is_active group by t.topic_number, q.level) x),
    'students', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.full_name, 'number', p.user_id_number, 'gender', p.gender, 'age', p.age,
      'email', (select u.email from auth.users u where u.id = p.id),
      -- What the student did and when. The website finds the chapter of a lab or a game.
      'log', (select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(l)) order by l.at desc), '[]') from (
        select 'notes' as kind, t.topic_number as topic, s.subtopic as item, null::text as title, null::numeric as score, null::numeric as max, s.finished_at as at
          from public.subtopic_progress s join public.topics t on t.id = s.topic_id where s.student_id = p.id and s.class_id = p_class
        union all select 'missions', t.topic_number, null, m.title, null, null, max(a.answered_at)
          from public.mission_answers a join public.mission_steps s on s.id = a.step_id join public.missions m on m.id = s.mission_id
          join public.topics t on t.id = m.topic_id
          join public.learning_progress d on d.topic_id = t.id and d.student_id = p.id and d.class_id = p_class and d.mission_completed
          where a.student_id = p.id and a.class_id = p_class group by t.topic_number, m.id, m.title
        union all select 'quiz', t.topic_number, null, null, a.score, a.max_score, a.submitted_at
          from public.quiz_attempts a join public.topics t on t.id = a.topic_id
          where a.student_id = p.id and a.class_id = p_class and a.status = 'graded'
        union all select 'practice', t.topic_number, q.level, null, count(*), null, max(a.solved_at)
          from public.practice_answers a join public.practice_questions q on q.id = a.question_id join public.topics t on t.id = q.topic_id
          where a.student_id = p.id and a.class_id = p_class and a.solved_at is not null group by t.topic_number, q.level
        union all select 'labs', b.topic_number, b.id, b.title, null, null, c.completed_at
          from public.cyber_lab_completions c join public.cyber_labs b on b.id = c.lab_id where c.student_id = p.id and c.class_id = p_class
        union all select 'sims', null, b.tool, b.title, null, null, c.completed_at
          from public.sim_completions c join public.sim_labs b on b.id = c.lab_id where c.student_id = p.id and c.class_id = p_class
        union all select 'games', null, c.game_id, null, c.best_stars, null, c.last_played_at
          from public.cyber_game_scores c where c.student_id = p.id and c.class_id = p_class
        union all select 'games', null, 'summit', null, c.best_stars, null, c.last_played_at
          from public.summit_scores c where c.student_id = p.id and c.class_id = p_class
      ) l where l.at is not null),
      'xp', (select coalesce(sum(x.xp_earned), 0) from public.xp_transactions x where x.student_id = p.id),
      'badges', (select coalesce(jsonb_agg(b.badge_name order by b.badge_order), '[]')
        from public.student_achievements s join public.achievements b on b.id = s.achievement_id where s.student_id = p.id),
      'notes', (select coalesce(jsonb_agg(t.topic_number), '[]') from public.learning_progress l join public.topics t on t.id = l.topic_id
        where l.student_id = p.id and l.class_id = p_class and l.notes_completed),
      'missions', (select coalesce(jsonb_agg(t.topic_number), '[]') from public.learning_progress l join public.topics t on t.id = l.topic_id
        where l.student_id = p.id and l.class_id = p_class and l.mission_completed),
      'quiz', (select coalesce(jsonb_object_agg(t.topic_number, jsonb_build_object('score', r.score, 'max', r.max_score, 'percent', r.percent, 'attempts', r.attempts)), '{}')
        from public.report_quiz r join public.topics t on t.id = r.topic_id where r.student_id = p.id and r.class_id = p_class),
      'practice', (select coalesce(jsonb_agg(x), '[]') from (
        select t.topic_number as topic, q.level, count(*) as count
        from public.practice_answers a join public.practice_questions q on q.id = a.question_id and q.is_active
        join public.topics t on t.id = q.topic_id and t.is_active
        where a.student_id = p.id and a.class_id = p_class and a.solved_at is not null group by t.topic_number, q.level) x),
      'labs', (select coalesce(jsonb_agg(c.lab_id), '[]') from public.cyber_lab_completions c where c.student_id = p.id and c.class_id = p_class),
      'sims', (select coalesce(jsonb_agg(c.lab_id), '[]') from public.sim_completions c where c.student_id = p.id and c.class_id = p_class),
      'games', (select coalesce(jsonb_object_agg(g.game_id, g.best_stars), '{}') from (
        select c.game_id, c.best_stars from public.cyber_game_scores c where c.student_id = p.id and c.class_id = p_class
        union all select 'summit', c.best_stars from public.summit_scores c where c.student_id = p.id and c.class_id = p_class) g)
    ) order by p.full_name, p.id), '[]')
      from public.student_enrolments e join public.profiles p on p.id = e.student_id and p.role = 'student' where e.class_id = p_class));
end;
$$;

-- One row for every class of the lecturer, or for all classes for an admin.
-- The website turns the counts into percentages with the totals.
create or replace function public.report_classes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select p.role into v_role from public.profiles p where p.id = auth.uid();
  if v_role is null or v_role not in ('lecturer', 'admin') then
    raise exception 'Only lecturers and admins can see the reports.';
  end if;
  return jsonb_build_object(
    'topics', (select count(*) from public.topics t where t.is_active),
    'questions', (select count(*) from public.practice_questions q join public.topics t on t.id = q.topic_id and t.is_active where q.is_active),
    'labs', (select count(*) from public.cyber_labs l where l.is_active),
    -- Every lecturer, also one without a class. A lecturer gets only themselves.
    'lecturers', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'number', p.user_id_number) order by p.full_name, p.id), '[]')
      from public.profiles p where p.role = 'lecturer' and (v_role = 'admin' or p.id = auth.uid())),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.class_name, 'status', public.class_status(c.id),
      'open_from', d.open_from, 'open_until', d.open_until,
      'lecturers', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name) order by p.full_name), '[]')
        from public.lecturer_classes lc join public.profiles p on p.id = lc.lecturer_id where lc.class_id = c.id),
      'students', m.students, 'xp', m.xp,
      'notes', (select count(*) from public.learning_progress l join public.topics t on t.id = l.topic_id and t.is_active
        where l.class_id = c.id and l.notes_completed and l.student_id = any (m.ids)),
      'missions', (select count(*) from public.learning_progress l join public.topics t on t.id = l.topic_id and t.is_active
        where l.class_id = c.id and l.mission_completed and l.student_id = any (m.ids)),
      'quizzes', q.quizzes, 'quiz_sum', q.quiz_sum,
      'practice', (select count(*) from public.practice_answers a join public.practice_questions k on k.id = a.question_id and k.is_active
        join public.topics t on t.id = k.topic_id and t.is_active
        where a.class_id = c.id and a.solved_at is not null and a.student_id = any (m.ids)),
      'labs', (select count(*) from public.cyber_lab_completions a join public.cyber_labs l on l.id = a.lab_id and l.is_active
        where a.class_id = c.id and a.student_id = any (m.ids)),
      'sims', (select count(*) from public.sim_completions a join public.sim_access s on s.lab_id = a.lab_id and s.class_id = c.id
        join public.sim_labs l on l.id = a.lab_id and l.is_active where a.class_id = c.id and a.student_id = any (m.ids)),
      'sims_open', (select count(*) from public.sim_access s join public.sim_labs l on l.id = s.lab_id and l.is_active where s.class_id = c.id),
      'stars', (select coalesce(sum(g.best_stars), 0) from (
        select a.student_id, a.best_stars from public.cyber_game_scores a where a.class_id = c.id
        union all select a.student_id, a.best_stars from public.summit_scores a where a.class_id = c.id) g where g.student_id = any (m.ids))
    ) order by array_position(array['open', 'soon', 'closed', 'ended'], public.class_status(c.id)), c.class_name, c.id), '[]')
      from public.classes c
      left join public.class_details d on d.class_id = c.id
      cross join lateral (
        select count(*) as students, coalesce(array_agg(p.id), '{}') as ids,
          (select coalesce(sum(x.xp_earned), 0) from public.xp_transactions x where x.student_id = any (array_agg(p.id))) as xp
        from public.student_enrolments e join public.profiles p on p.id = e.student_id and p.role = 'student' where e.class_id = c.id
      ) m
      cross join lateral (
        select count(*) as quizzes, coalesce(sum(r.percent), 0) as quiz_sum
        from public.report_quiz r join public.topics t on t.id = r.topic_id and t.is_active
        where r.class_id = c.id and r.student_id = any (m.ids)
      ) q
      where v_role = 'admin' or exists (select 1 from public.lecturer_classes lc where lc.class_id = c.id and lc.lecturer_id = auth.uid())));
end;
$$;

-- The pre- and post-surveys of one class, or of all classes (admins only), as numbers of the whole group.
-- counts: how many students chose each answer. mean: 1 to 5, or the percentage of right answers.
-- change: only the students who answered both surveys. least: the smallest group that is shown.
create or replace function public.survey_report(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_least integer := 1;
begin
  if p_class is null then
    if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
      raise exception 'Please choose one of your classes.';
    end if;
  else
    perform public.check_report_class(p_class);
  end if;
  if exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'lecturer') then v_least := 5; end if;

  return (
    with response as (
      select r.topic_id, r.student_id, r.class_id, r.phase, r.answers, r.late
      from public.survey_responses r join public.survey_participants a on a.student_id = r.student_id and a.agreed
      where r.answers <> '{}' and (p_class is null or r.class_id = p_class)
    ), value as (
      -- Every answer that is a number, and what it is worth in the mean
      select q.id as question_id, r.student_id, r.class_id, r.phase, (r.answers ->> q.id::text)::integer as answer,
        case when q.kind = 'likert' then (r.answers ->> q.id::text)::numeric
          when q.correct is not null then case when (r.answers ->> q.id::text)::integer = q.correct then 100 else 0 end end as worth
      from response r join public.survey_questions q on q.topic_id = r.topic_id and q.kind in ('likert', 'choice')
      where jsonb_typeof(r.answers -> q.id::text) = 'number'
    ), result as (
      select v.question_id, v.phase, count(*) as n, round(avg(v.worth), 2) as mean, round(stddev_samp(v.worth), 2) as sd
      from value v group by v.question_id, v.phase having count(*) >= v_least
    ), change as (
      select a.question_id, count(*) as n, round(avg(b.worth - a.worth), 2) as mean
      from value a join value b on b.question_id = a.question_id and b.student_id = a.student_id
        and b.class_id is not distinct from a.class_id and b.phase = 'post'
      where a.phase = 'pre' and a.worth is not null group by a.question_id having count(*) >= v_least
    )
    select jsonb_build_object('least', v_least, 'chapters', coalesce(jsonb_agg(jsonb_build_object(
      'topic', t.topic_number, 'title', t.title,
      'pre', (select count(*) from response r where r.topic_id = t.id and r.phase = 'pre'),
      'post', (select count(*) from response r where r.topic_id = t.id and r.phase = 'post'),
      'both', (select count(*) from response r join response o on o.topic_id = r.topic_id and o.student_id = r.student_id
        and o.class_id is not distinct from r.class_id and o.phase = 'post' where r.topic_id = t.id and r.phase = 'pre'),
      'late', (select count(distinct (r.student_id, r.class_id)) from response r where r.topic_id = t.id and r.late),
      'questions', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', q.id, 'number', q.number, 'phase', q.phase, 'kind', q.kind, 'question', q.question, 'options', q.options, 'correct', q.correct,
        'pre', (select to_jsonb(r) - 'question_id' - 'phase' from result r where r.question_id = q.id and r.phase = 'pre'),
        'post', (select to_jsonb(r) - 'question_id' - 'phase' from result r where r.question_id = q.id and r.phase = 'post'),
        'change', (select to_jsonb(c) - 'question_id' from change c where c.question_id = q.id),
        'counts', (select coalesce(jsonb_agg(jsonb_build_object('phase', n.phase, 'answer', n.answer, 'count', n.count)), '[]') from (
          select v.phase, v.answer, count(*) as count from value v
          where v.question_id = q.id and exists (select 1 from result r where r.question_id = q.id and r.phase = v.phase)
          group by v.phase, v.answer) n)
      ) order by q.number), '[]') from (
        -- The numbers are the same as on the page Research Surveys.
        select s.*, row_number() over (order by s.position, s.id) as number from public.survey_questions s
        where s.topic_id = t.id and (s.is_active or exists (select 1 from public.survey_responses r where r.topic_id = t.id and r.answers ? s.id::text))
      ) q where q.kind in ('likert', 'choice'))
    ) order by t.topic_number), '[]'))
    from public.topics t
    where t.is_active and exists (select 1 from public.survey_questions q where q.topic_id = t.id));
end;
$$;

revoke all on function public.check_report_class(uuid), public.class_report(uuid), public.report_classes(), public.survey_report(uuid)
  from public, anon, authenticated;
grant execute on function public.class_report(uuid), public.report_classes(), public.survey_report(uuid) to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'Reports are ready, with emails, dates and times' as result, (select count(*) from public.classes) as classes;
