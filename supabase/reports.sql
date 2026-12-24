-- Reports: the numbers of a class, of every student, of every lecturer, and of the pre- and post-surveys.
--   * A lecturer gets the reports of their own classes. An admin gets the reports of all classes.
--   * A lecturer sees the surveys as numbers of the whole class only, after five students have answered.
--     The answers of one student stay with the admin, as the students were promised.
--     So the activity log has no surveys in it.
--
-- Run class_sessions.sql, user_profile.sql and tests.sql first. Safe to run more than once.
-- It keeps the time when a student starts something: see student_attempts below.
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
  if to_regclass('public.test_results') is null then
    raise exception 'Please run supabase/tests.sql first, then run this file again.';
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

-- ------------------------------------------------------------------ when a student starts something

-- One row for every attempt at notes, a case study, a lab, a game or a level of the Quiz Games, also when it is not finished.
-- Chapter quizzes and tests have their own tables with these times: quiz_attempts and test_attempts.
-- item: the subtopic, the id of the case study, lab or game, or the topic and the level. answers and score: only for games.
do $$
begin
  if to_regclass('public.student_attempts') is not null then
    return;
  end if;
  create table public.student_attempts (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (id) on delete cascade,
    class_id uuid not null references public.classes (id) on delete cascade,
    kind text not null check (kind in ('notes', 'missions', 'labs', 'sims', 'games', 'practice')),
    item text not null,
    started_at timestamptz not null default now(),
    finished_at timestamptz,
    answers integer,
    score integer
  );
  create index student_attempts_class on public.student_attempts (class_id, student_id);
  create index student_attempts_item on public.student_attempts (student_id, kind, item, started_at desc);

  -- What is known from before: every game, and the days on which Quiz Games were solved.
  insert into public.student_attempts (id, student_id, class_id, kind, item, started_at, finished_at, score)
  select g.id, g.student_id, s.class_id, 'games', g.game_id, g.started_at, g.finished_at, g.stars
  from public.cyber_game_plays g
  join lateral (select c.class_id from public.cyber_game_scores c
    where c.student_id = g.student_id and c.game_id = g.game_id and c.class_id is not null
    order by c.last_played_at < g.started_at, c.last_played_at limit 1) s on true;
  insert into public.student_attempts (id, student_id, class_id, kind, item, started_at, finished_at, score)
  select g.id, g.student_id, s.class_id, 'games', 'summit', g.started_at, g.finished_at, g.stars
  from public.summit_games g
  join lateral (select c.class_id from public.summit_scores c where c.student_id = g.student_id and c.class_id is not null
    order by c.last_played_at < g.started_at, c.last_played_at limit 1) s on true;
  insert into public.student_attempts (student_id, class_id, kind, item, started_at, finished_at, answers, score)
  select a.student_id, a.class_id, 'practice', q.topic_id || ':' || q.level, min(a.solved_at), max(a.solved_at), sum(a.tries), count(*)
  from public.practice_answers a join public.practice_questions q on q.id = a.question_id
  where a.solved_at is not null and a.class_id is not null
  group by a.student_id, a.class_id, q.topic_id, q.level, a.solved_at::date;
end;
$$;
-- Lecturers and admins have no class for their own practice.
alter table public.student_attempts alter column class_id drop not null;
alter table public.student_attempts enable row level security;
revoke all on public.student_attempts from public, anon, authenticated;

-- The website calls this when a student opens notes, a case study or a lab.
-- Opening the same page again within 30 minutes is still the same attempt.
create or replace function public.start_activity(p_kind text, p_item text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_class uuid := public.my_class();
  v_known boolean;
begin
  if v_class is null and not public.is_staff() then
    return; -- no open class
  end if;
  v_known := case p_kind
    when 'notes' then exists (select 1 from public.learning_notes n where n.subtopic = p_item)
    when 'missions' then exists (select 1 from public.missions m where m.id::text = p_item)
    when 'labs' then exists (select 1 from public.cyber_labs l where l.id = p_item)
    when 'sims' then exists (select 1 from public.sim_labs l join public.sim_access a on a.lab_id = l.id and a.class_id = v_class where l.id = p_item)
    else false end;
  if not v_known then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('attempt' || v_student || p_kind || p_item, 0));
  insert into public.student_attempts (student_id, class_id, kind, item)
  select v_student, v_class, p_kind, p_item
  where not exists (select 1 from public.student_attempts a
    where a.student_id = v_student and a.class_id is not distinct from v_class and a.kind = p_kind and a.item = p_item and a.started_at > now() - interval '30 minutes');
end;
$$;

-- Games keep their own start and end. This copies them, because a game that is not finished is deleted later.
create or replace function public.note_game_attempt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class uuid;
begin
  if tg_op = 'UPDATE' then
    update public.student_attempts set finished_at = new.finished_at, score = new.stars where id = new.id;
    return null;
  end if;
  v_class := public.my_class();
  if v_class is not null or public.is_staff() then
    insert into public.student_attempts (id, student_id, class_id, kind, item, started_at)
    values (new.id, new.student_id, v_class, 'games', coalesce(to_jsonb(new) ->> 'game_id', 'summit'), new.started_at);
  end if;
  return null;
end;
$$;
drop trigger if exists note_game_attempt on public.cyber_game_plays;
create trigger note_game_attempt after insert or update on public.cyber_game_plays
  for each row execute function public.note_game_attempt();
drop trigger if exists note_game_attempt on public.summit_games;
create trigger note_game_attempt after insert or update on public.summit_games
  for each row execute function public.note_game_attempt();

-- Quiz Games: the answers of one level belong to one attempt until the student stops for 30 minutes.
create or replace function public.note_practice_attempt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item text;
  v_attempt uuid;
  v_solved integer := (new.solved_at is not null)::integer;
begin
  if auth.uid() is null or (new.class_id is null and not public.is_staff()) then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    v_solved := (new.solved_at is not null and old.solved_at is null)::integer;
  end if;
  select q.topic_id || ':' || q.level into v_item from public.practice_questions q where q.id = new.question_id;
  select a.id into v_attempt from public.student_attempts a
  where a.student_id = new.student_id and a.class_id is not distinct from new.class_id and a.kind = 'practice' and a.item = v_item
    and a.finished_at > now() - interval '30 minutes'
  order by a.finished_at desc limit 1;
  if v_attempt is null then
    insert into public.student_attempts (student_id, class_id, kind, item, finished_at, answers, score)
    values (new.student_id, new.class_id, 'practice', v_item, now(), 1, v_solved);
  else
    update public.student_attempts set finished_at = now(), answers = answers + 1, score = score + v_solved where id = v_attempt;
  end if;
  return null;
end;
$$;
drop trigger if exists note_practice_attempt on public.practice_answers;
create trigger note_practice_attempt after insert or update on public.practice_answers
  for each row execute function public.note_practice_attempt();

-- Every attempt of one student in one class. again: it was already finished before this attempt.
create or replace function public.report_attempts(p_student uuid, p_class uuid)
returns table (kind text, topic integer, item text, title text, started timestamptz, finished timestamptz, score numeric, max numeric, again boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with attempt as (
    select a.* from public.student_attempts a where a.student_id = p_student and a.class_id is not distinct from p_class
  ), step as (
    -- Notes, case studies and labs are finished once. first: the first answer, for work from before student_attempts.
    select 'notes' as kind, s.subtopic as item, null::timestamptz as first, s.finished_at as finished
      from public.subtopic_progress s where s.student_id = p_student and s.class_id is not distinct from p_class
    union all
    select 'missions', s.mission_id::text, min(a.answered_at),
      case when count(*) >= (select count(*) from public.mission_steps x where x.mission_id = s.mission_id) then max(a.answered_at) end
      from public.mission_answers a join public.mission_steps s on s.id = a.step_id
      where a.student_id = p_student and a.class_id is not distinct from p_class group by s.mission_id
    union all
    select 'labs', x.lab_id, min(x.first), max(x.finished) from (
      select a.lab_id, a.answered_at as first, null::timestamptz as finished from public.cyber_lab_answers a where a.student_id = p_student and a.class_id is not distinct from p_class
      union all select c.lab_id, null, c.completed_at from public.cyber_lab_completions c where c.student_id = p_student and c.class_id is not distinct from p_class) x group by x.lab_id
    union all
    select 'sims', x.lab_id, min(x.first), max(x.finished) from (
      select a.lab_id, a.answered_at as first, null::timestamptz as finished from public.sim_answers a where a.student_id = p_student and a.class_id is not distinct from p_class
      union all select c.lab_id, null, c.completed_at from public.sim_completions c where c.student_id = p_student and c.class_id is not distinct from p_class) x group by x.lab_id
  ), work as (
    select a.kind, a.item, a.started_at as started,
      case when a.kind in ('games', 'practice') then a.finished_at
        when s.finished >= a.started_at and not exists (select 1 from attempt b
          where b.kind = a.kind and b.item = a.item and b.started_at > a.started_at and b.started_at <= s.finished) then s.finished end as finished,
      a.score, a.answers, coalesce(s.finished < a.started_at, false) as again
    from attempt a left join step s on s.kind = a.kind and s.item = a.item
    union all
    select s.kind, s.item, s.first,
      case when not exists (select 1 from attempt b where b.kind = s.kind and b.item = s.item and b.started_at <= s.finished) then s.finished end,
      null, null, false
    from step s where not exists (select 1 from attempt b where b.kind = s.kind and b.item = s.item and b.started_at <= coalesce(s.first, s.finished))
  )
  select w.kind, coalesce(t.topic_number, m.topic_number, l.topic_number, p.topic_number)::integer,
    case w.kind when 'sims' then i.tool when 'practice' then split_part(w.item, ':', 2) else w.item end,
    coalesce(m.title, l.title, i.title), w.started, w.finished, w.score::numeric, w.answers::numeric, w.again
  from work w
  left join lateral (select t.topic_number from public.learning_notes n join public.topics t on t.id = n.topic_id
    where w.kind = 'notes' and n.subtopic = w.item limit 1) t on true
  left join lateral (select t.topic_number, m.title from public.missions m join public.topics t on t.id = m.topic_id
    where w.kind = 'missions' and m.id::text = w.item) m on true
  left join public.cyber_labs l on w.kind = 'labs' and l.id = w.item
  left join public.sim_labs i on w.kind = 'sims' and i.id = w.item
  left join public.topics p on w.kind = 'practice' and p.id::text = split_part(w.item, ':', 1)
  union all
  select 'quiz', t.topic_number, null, null, a.started_at, a.submitted_at, a.score, a.max_score, false
  from public.quiz_attempts a join public.topics t on t.id = a.topic_id
  where a.student_id = p_student and a.class_id is not distinct from p_class and coalesce(a.started_at, a.submitted_at) is not null
  union all
  select 'tests', t.topic_number, t.id, t.title, a.started_at, a.submitted_at, a.score, a.max_score, false
  from public.test_attempts a join public.tests t on t.id = a.test_id
  where a.student_id = p_student and a.class_id is not distinct from p_class;
$$;

-- The attempts of the person who asks, for the page My Activity: [{ class, attempts }].
create or replace function public.my_attempts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('class', c.class_name, 'attempts', x.attempts) order by c.class_name), '[]')
  from (
    select null::uuid as id
    union select a.class_id from public.student_attempts a where a.student_id = auth.uid()
    union select a.class_id from public.quiz_attempts a where a.student_id = auth.uid()
    union select a.class_id from public.subtopic_progress a where a.student_id = auth.uid()
    union select a.class_id from public.mission_answers a where a.student_id = auth.uid()
    union select a.class_id from public.cyber_lab_answers a where a.student_id = auth.uid()
    union select a.class_id from public.sim_answers a where a.student_id = auth.uid()
    union select a.class_id from public.test_attempts a where a.student_id = auth.uid()
  ) mine
  left join public.classes c on c.id = mine.id
  cross join lateral (
    select jsonb_agg(jsonb_strip_nulls(to_jsonb(a)) order by coalesce(a.started, a.finished) desc) as attempts
    from public.report_attempts(auth.uid(), mine.id) a
  ) x
  where x.attempts is not null;
$$;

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
    'tests', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title) order by t.position), '[]')
      from public.tests t where t.is_active and exists (select 1 from public.test_questions q where q.question_set = t.question_set and q.is_active)),
    'levels', (select coalesce(jsonb_agg(x), '[]') from (
      select t.topic_number as topic, q.level, count(*) as total
      from public.practice_questions q join public.topics t on t.id = q.topic_id and t.is_active
      where q.is_active group by t.topic_number, q.level) x),
    'students', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.full_name, 'number', p.user_id_number, 'gender', p.gender, 'age', p.age,
      'email', (select u.email from auth.users u where u.id = p.id),
      -- Every attempt, newest first. The website finds the chapter of a game.
      'attempts', (select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(a)) order by coalesce(a.started, a.finished) desc), '[]')
        from public.report_attempts(p.id, p_class) a),
      'xp', (select coalesce(sum(x.xp_earned), 0) from public.xp_transactions x where x.student_id = p.id),
      'badges', (select coalesce(jsonb_agg(b.badge_name order by b.badge_order), '[]')
        from public.student_achievements s join public.achievements b on b.id = s.achievement_id where s.student_id = p.id),
      'notes', (select coalesce(jsonb_agg(t.topic_number), '[]') from public.learning_progress l join public.topics t on t.id = l.topic_id
        where l.student_id = p.id and l.class_id = p_class and l.notes_completed),
      'missions', (select coalesce(jsonb_agg(t.topic_number), '[]') from public.learning_progress l join public.topics t on t.id = l.topic_id
        where l.student_id = p.id and l.class_id = p_class and l.mission_completed),
      'quiz', (select coalesce(jsonb_object_agg(t.topic_number, jsonb_build_object('score', r.score, 'max', r.max_score, 'percent', r.percent, 'attempts', r.attempts)), '{}')
        from public.report_quiz r join public.topics t on t.id = r.topic_id where r.student_id = p.id and r.class_id = p_class),
      'tests', (select coalesce(jsonb_object_agg(r.test_id, jsonb_build_object('score', r.score, 'max', r.max_score, 'percent', r.percent,
          'parts', r.parts, 'attempts', r.attempts, 'again', r.reopened)), '{}')
        from public.test_results r where r.student_id = p.id and r.class_id = p_class),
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
      'quizzes', q.quizzes, 'quiz_sum', q.quiz_sum, 'tests', e.tests, 'test_sum', e.test_sum,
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
      cross join lateral (
        select count(*) as tests, coalesce(sum(r.percent), 0) as test_sum
        from public.test_results r join public.tests t on t.id = r.test_id and t.is_active
        where r.class_id = c.id and r.student_id = any (m.ids)
      ) e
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

revoke all on function public.start_activity(text, text), public.note_game_attempt(), public.note_practice_attempt(), public.report_attempts(uuid, uuid), public.my_attempts(),
  public.check_report_class(uuid), public.class_report(uuid), public.report_classes(), public.survey_report(uuid)
  from public, anon, authenticated;
grant execute on function public.start_activity(text, text), public.my_attempts(), public.class_report(uuid), public.report_classes(), public.survey_report(uuid) to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'Reports are ready, and everybody sees their own attempts' as result, (select count(*) from public.student_attempts) as attempts, (select count(*) from public.classes) as classes;
