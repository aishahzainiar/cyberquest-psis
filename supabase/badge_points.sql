-- How much XP each badge needs. Run supabase/xp_badges.sql first.
-- To change the XP, change the numbers below and run this whole file again.
-- Badges are then counted again for everybody: a badge that a student has enough XP for
-- is given, and a badge that needs more XP than the student has is taken back.
begin;

do $$
begin
  if to_regprocedure('public.has_earned_badge(uuid, text, integer)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

create temporary table badge_points (name text, description text, xp integer, position integer) on commit drop;
insert into badge_points values
  ('Cyber Rookie',      'Your first steps as a Cyber Hero.', 50, 1),
  ('Threat Hunter',     'You can spot trouble before it spreads.', 200, 2),
  ('Security Defender', 'You know how to keep attackers out.', 400, 3),
  ('Cyber Guardian',    'People and data are safer with you around.', 700, 4),
  ('Cyber Expert',      'You have real skill in every part of cybersecurity.', 1000, 5),
  ('Cyber Champion',    'The highest rank. A true hero of CYBERQUEST!', 1500, 6);

do $$
declare
  v_missing text;
begin
  select string_agg(b.name, ', ') into v_missing
  from badge_points b
  where not exists (select 1 from public.achievements a where a.badge_name = b.name);
  if v_missing is not null then
    raise exception 'These badges were not found, so nothing was changed: %', v_missing;
  end if;
end;
$$;

update public.achievements a
set xp_requirement = b.xp, description = b.description, badge_order = b.position, is_active = true
from badge_points b
where a.badge_name = b.name;

-- A badge is earned with XP only, so the badges always match the XP on the leaderboard.
create or replace function public.has_earned_badge(p_student uuid, p_name text, p_xp integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_xp > 0 and coalesce(sum(x.xp_earned), 0) >= p_xp
  from public.xp_transactions x where x.student_id = p_student;
$$;

revoke all on function public.has_earned_badge(uuid, text, integer) from public, anon, authenticated;

delete from public.student_achievements s
using public.achievements a
where a.id = s.achievement_id
  and not public.has_earned_badge(s.student_id, a.badge_name, a.xp_requirement);

insert into public.student_achievements (student_id, achievement_id, unlocked_at)
select p.id, a.id, now()
from public.profiles p
cross join public.achievements a
where a.is_active and public.has_earned_badge(p.id, a.badge_name, a.xp_requirement)
on conflict (student_id, achievement_id) do nothing;

commit;

select a.badge_order, a.badge_name, a.xp_requirement as xp_needed, count(p.id) as students_unlocked
from public.achievements a
left join public.student_achievements s on s.achievement_id = a.id
left join public.profiles p on p.id = s.student_id and p.role = 'student'
where a.is_active
group by a.id, a.badge_order, a.badge_name, a.xp_requirement
order by a.badge_order;
