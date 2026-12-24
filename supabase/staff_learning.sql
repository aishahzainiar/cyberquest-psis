-- Lets lecturers and admins use everything that students use: notes, missions, quizzes,
-- games, labs, badges and class games, without the locks between the steps.
-- Their work never appears in student lists, analytics or the student leaderboard.
--
-- Run this file last. Run it again after running any other file of this folder again,
-- because those files bring back the rule "students only". Safe to run more than once.
-- After this file, run class_sessions.sql again too.
begin;

do $$
begin
  if to_regprocedure('public.start_quiz(uuid)') is null
    or to_regprocedure('public.award_student_rewards(uuid)') is null
    or to_regclass('public.lecturer_classes') is null then
    raise exception 'Please run supabase/quiz.sql, missions.sql and xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

-- Is the person who is logged in a lecturer or an admin?
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('lecturer', 'admin'));
$$;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- Every result is stored with a class. Students use the class they are enrolled in. Staff
-- use a class they teach, or else the first active class. Only database functions read this.
create or replace view public.player_enrolments as
  select e.student_id, e.class_id, e.enrolled_at from public.student_enrolments e
  union all
  select p.id, c.id, null
  from public.profiles p
  cross join lateral (
    select a.id from public.classes a
    where a.is_active
    order by exists (
      select 1 from public.lecturer_classes lc where lc.class_id = a.id and lc.lecturer_id = p.id
    ) desc, a.class_name, a.id
    limit 1
  ) c
  where p.role in ('lecturer', 'admin');
revoke all on public.player_enrolments from public, anon, authenticated;

-- Changes "students only" to "students and staff" in the functions that are installed.
do $$
declare
  v_name text;
  v_function record;
  v_old text;
  v_new text;
begin
  foreach v_name in array array[
    'start_quiz', 'submit_quiz', 'answer_mission_step', 'award_student_rewards',
    'start_cyber_game', 'answer_cyber_game', 'start_summit_game', 'send_summit_message',
    'answer_cyber_lab', 'join_game_room', 'pay_game_xp'
  ] loop
    for v_function in
      select p.oid from pg_catalog.pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname = v_name
    loop
      v_old := pg_catalog.pg_get_functiondef(v_function.oid);
      v_new := replace(v_old, 'p.role = ''student''', 'p.role in (''student'', ''lecturer'', ''admin'')');
      v_new := replace(v_new, 'public.student_enrolments e', 'public.player_enrolments e');
      if v_new ~ '(role = ''student''|student_enrolments)' then
        raise exception 'The function % has a different version. Nothing was changed.', v_name;
      end if;
      if v_new <> v_old then
        execute v_new;
      end if;
    end loop;
  end loop;
end;
$$;

-- Staff may open the steps of a topic in any order.
do $$
declare
  v_table text;
begin
  if to_regprocedure('public.check_topic_order()') is not null then
    foreach v_table in array array['mission_answers', 'quiz_attempts'] loop
      if exists (
        select 1 from pg_catalog.pg_trigger t
        where t.tgname = 'check_topic_order' and t.tgrelid = to_regclass('public.' || v_table)
      ) then
        execute format('drop trigger check_topic_order on public.%I', v_table);
        execute format('create trigger check_topic_order before insert on public.%I
          for each row when (not public.is_staff()) execute function public.check_topic_order()', v_table);
      end if;
    end loop;
  end if;
end;
$$;

-- Staff read what is active, and only their own results, just like students.
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'topics', 'missions', 'quiz_questions', 'achievements'
  ] loop
    execute format('drop policy if exists "Staff read active content" on public.%I', v_table);
    execute format('create policy "Staff read active content" on public.%I for select to authenticated
      using (is_active and (select public.is_staff()))', v_table);
  end loop;

  drop policy if exists "Staff read notes" on public.learning_notes;
  create policy "Staff read notes" on public.learning_notes for select to authenticated
    using ((select public.is_staff()));

  foreach v_table in array array[
    'learning_progress', 'quiz_attempts', 'mission_answers', 'xp_transactions', 'student_achievements',
    'summit_scores', 'cyber_game_scores', 'cyber_lab_answers', 'cyber_lab_completions'
  ] loop
    if to_regclass('public.' || v_table) is not null then
      execute format('drop policy if exists "Staff read own work" on public.%I', v_table);
      execute format('create policy "Staff read own work" on public.%I for select to authenticated
        using (student_id = (select auth.uid()) and (select public.is_staff()))', v_table);
    end if;
  end loop;
end;
$$;

drop policy if exists "Staff add own notes progress" on public.learning_progress;
create policy "Staff add own notes progress" on public.learning_progress for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.is_staff()));
drop policy if exists "Staff update own notes progress" on public.learning_progress;
create policy "Staff update own notes progress" on public.learning_progress for update to authenticated
  using (student_id = (select auth.uid()) and (select public.is_staff()))
  with check (student_id = (select auth.uid()) and (select public.is_staff()));

-- The student leaderboard of one class, for its lecturers and for admins.
create or replace function public.staff_leaderboard(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and (p.role = 'admin' or (p.role = 'lecturer' and exists (
      select 1 from public.lecturer_classes lc where lc.lecturer_id = p.id and lc.class_id = p_class
    )))
  ) then
    raise exception 'Please choose one of your classes.';
  end if;

  return jsonb_build_object(
    'class_name', (select c.class_name from public.classes c where c.id = p_class),
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'rank', r.rank, 'username', r.username, 'avatar', r.avatar, 'avatar_color', r.avatar_color,
        'xp', r.xp, 'badges', r.badges, 'is_me', false
      ) order by r.place), '[]'::jsonb)
      from (
        select s.*,
          rank() over (order by s.xp desc) as rank,
          row_number() over (order by s.xp desc, s.last_xp, s.id) as place
        from (
          select p.id, p.username, p.avatar, p.avatar_color, x.xp, x.last_xp,
            (select count(*) from public.student_achievements a where a.student_id = p.id) as badges
          from public.profiles p
          cross join lateral (
            select coalesce(sum(t.xp_earned), 0) as xp, max(t.created_at) as last_xp
            from public.xp_transactions t where t.student_id = p.id
          ) x
          where p.role = 'student' and exists (
            select 1 from public.student_enrolments e where e.student_id = p.id and e.class_id = p_class
          )
        ) s
      ) r
      where r.place <= 10 and r.xp > 0
    )
  );
end;
$$;
revoke all on function public.staff_leaderboard(uuid) from public, anon;
grant execute on function public.staff_leaderboard(uuid) to authenticated;

commit;

-- Lets the website see the changes straight away.
notify pgrst, 'reload schema';

select 'Lecturers and admins can now use every student page' as result;
