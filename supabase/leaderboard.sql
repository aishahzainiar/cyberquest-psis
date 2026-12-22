-- Class leaderboard. Run supabase/xp_badges.sql and supabase/user_profile.sql first.
-- Safe to run more than once.
begin;

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'username'
  ) then
    raise exception 'Please run supabase/user_profile.sql first, then run this file again.';
  end if;
end;
$$;

-- The ten students with the most XP in the caller's class, and the caller.
-- Classmates see only a username and an icon, never a full name, ID or email.
create or replace function public.class_leaderboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_class uuid;
  v_name text;
begin
  select c.id, c.class_name into v_class, v_name
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  join public.profiles p on p.id = e.student_id and p.role = 'student'
  where e.student_id = v_student and c.is_active
  order by e.enrolled_at desc nulls last
  limit 1;
  if v_class is null then
    return jsonb_build_object('class_name', null, 'rows', '[]'::jsonb);
  end if;

  return jsonb_build_object('class_name', v_name, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'rank', r.rank, 'username', r.username, 'avatar', r.avatar, 'avatar_color', r.avatar_color,
      'xp', r.xp, 'badges', r.badges, 'is_me', r.id = v_student
    ) order by r.place), '[]'::jsonb)
    from (
      select s.*,
        rank() over (order by s.xp desc) as rank, -- the same XP gives the same rank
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
          select 1 from public.student_enrolments e where e.student_id = p.id and e.class_id = v_class
        )
      ) s
    ) r
    where (r.place <= 10 and r.xp > 0) or r.id = v_student
  ));
end;
$$;

revoke all on function public.class_leaderboard() from public, anon;
grant execute on function public.class_leaderboard() to authenticated;

commit;

-- Lets the website see the new function straight away.
notify pgrst, 'reload schema';

select 'Leaderboard is ready' as result;
