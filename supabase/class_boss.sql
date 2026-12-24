-- The Class Boss. Every week, from Monday to Sunday in Malaysia, a new boss visits every open class.
--   * Its health grows with the number of students. All XP that the class earns in that week is damage.
--   * When the health is gone, every student of the class gets 20 XP and a message. That XP is no damage.
--   * Nobody has to start anything. A lecturer can make the boss weaker, stronger, or switch it off.
-- The names and pictures of the bosses are in src/bosses.js.
--
-- Run class_sessions.sql and notifications.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.my_class()') is null then
    raise exception 'Please run supabase/class_sessions.sql first, then run this file again.';
  end if;
  if to_regclass('public.notifications') is null then
    raise exception 'Please run supabase/notifications.sql first, then run this file again.';
  end if;
end;
$$;

alter table public.class_details add column if not exists boss_level text not null default 'normal';
-- The day of the first boss of a class.
alter table public.class_details add column if not exists boss_since date not null default current_date;
alter table public.class_details drop constraint if exists class_details_boss_level_check;
alter table public.class_details add constraint class_details_boss_level_check
  check (boss_level in ('off', 'easy', 'normal', 'hard'));

create table if not exists public.class_boss_wins (
  class_id uuid not null references public.classes (id) on delete cascade,
  week date not null, -- its Monday
  health integer not null,
  won_at timestamptz not null default now(),
  primary key (class_id, week)
);
alter table public.class_boss_wins enable row level security;
revoke all on public.class_boss_wins from public, anon, authenticated;

create index if not exists xp_transactions_class_time on public.xp_transactions (class_id, created_at);

-- A new kind of message in the inbox.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('welcome', 'new_users', 'role', 'class_joined', 'new_students', 'class_given', 'homework', 'badge', 'message', 'boss'));

-- The Monday of this week in Malaysia.
create or replace function public.boss_week()
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', now() at time zone 'Asia/Kuala_Lumpur')::date;
$$;

-- The hits on the boss of one week.
create or replace function public.boss_hits(p_class uuid, p_week date)
returns table (student_id uuid, damage integer, source text, hit_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select x.student_id, x.xp_earned, x.source_type::text, x.created_at
  from public.xp_transactions x
  where x.class_id = p_class
    and x.created_at >= p_week::timestamp at time zone 'Asia/Kuala_Lumpur'
    and x.created_at < (p_week + 7)::timestamp at time zone 'Asia/Kuala_Lumpur'
    and not starts_with(x.event_key, 'boss:');
$$;

-- The full health of the boss of a class, or null when the class has no boss now.
create or replace function public.boss_health(p_class uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(1, (select count(*) from public.student_enrolments e
      join public.profiles p on p.id = e.student_id and p.role = 'student' where e.class_id = p_class))::integer
    * case d.boss_level when 'easy' then 30 when 'normal' then 60 when 'hard' then 100 end
  from public.class_details d
  where d.class_id = p_class and d.boss_level <> 'off' and public.class_is_open(p_class);
$$;

-- Ends the fight when the health is gone. Only the first caller adds the win, so the XP is given once.
create or replace function public.settle_boss(p_class uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week date := public.boss_week();
  v_health integer := public.boss_health(p_class);
begin
  if v_health is null or exists (select 1 from public.class_boss_wins w where w.class_id = p_class and w.week = v_week)
    or (select coalesce(sum(h.damage), 0) from public.boss_hits(p_class, v_week) h) < v_health then
    return;
  end if;
  insert into public.class_boss_wins (class_id, week, health) values (p_class, v_week, v_health) on conflict do nothing;
  if not found then return; end if;

  insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
  select e.student_id, p_class, 'bonus', 'boss:' || p_class || ':' || v_week || ':' || e.student_id, 20, 'Class Boss defeated'
  from public.student_enrolments e join public.profiles p on p.id = e.student_id and p.role = 'student'
  where e.class_id = p_class
  order by e.student_id
  on conflict (event_key) do nothing;

  insert into public.student_achievements (student_id, achievement_id, unlocked_at)
  select e.student_id, a.id, now()
  from public.student_enrolments e
  join public.profiles p on p.id = e.student_id and p.role = 'student'
  cross join public.achievements a
  where e.class_id = p_class and a.is_active and public.has_earned_badge(e.student_id, a.badge_name, a.xp_requirement)
  order by e.student_id
  on conflict (student_id, achievement_id) do nothing;

  insert into public.notifications (user_id, kind, data)
  select e.student_id, 'boss', jsonb_build_object('week', v_week, 'class', c.class_name)
  from public.student_enrolments e
  join public.profiles p on p.id = e.student_id and p.role = 'student'
  join public.classes c on c.id = e.class_id
  where e.class_id = p_class;
end;
$$;

-- A problem with the boss must never stop a student from earning XP.
create or replace function public.hit_boss()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.settle_boss(new.class_id);
  return null;
exception when others then
  raise warning 'Class Boss: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists hit_boss on public.xp_transactions;
create trigger hit_boss after insert on public.xp_transactions
  for each row when (new.class_id is not null and not starts_with(new.event_key, 'boss:'))
  execute function public.hit_boss();

-- The boss of a class. A student sees the class they learn in now, and staff choose one of their classes.
-- Classmates see only usernames and pictures, never full names.
create or replace function public.class_boss(p_class uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_staff boolean := public.is_staff();
  v_class uuid;
  v_week date := public.boss_week();
  v_health integer;
  v_win public.class_boss_wins;
begin
  if v_staff then
    perform public.check_class(p_class);
    v_class := p_class;
  else
    v_class := public.my_class();
  end if;
  if v_class is null then return jsonb_build_object('class_name', null); end if;

  perform public.settle_boss(v_class); -- two hits at the same moment may have missed the win
  select * into v_win from public.class_boss_wins w where w.class_id = v_class and w.week = v_week;
  v_health := coalesce(v_win.health, public.boss_health(v_class));

  return jsonb_build_object(
    'class_name', (select c.class_name from public.classes c where c.id = v_class),
    'open', public.class_is_open(v_class),
    'level', (select d.boss_level from public.class_details d where d.class_id = v_class),
    'week', v_week,
    'leaves_at', (v_week + 7)::timestamp at time zone 'Asia/Kuala_Lumpur',
    'health', v_health,
    'won_at', v_win.won_at,
    'damage', (select coalesce(sum(h.damage), 0) from public.boss_hits(v_class, v_week) h),
    'my_damage', (select coalesce(sum(h.damage), 0) from public.boss_hits(v_class, v_week) h where h.student_id = v_me),
    'students', (select count(*) from public.student_enrolments e
      join public.profiles p on p.id = e.student_id and p.role = 'student' where e.class_id = v_class),
    'heroes', (select coalesce(jsonb_agg(jsonb_build_object('username', p.username, 'avatar', p.avatar,
        'avatar_color', p.avatar_color, 'is_me', p.id = v_me) order by p.id = v_me desc, g.last_hit desc, p.id), '[]')
      from (select h.student_id, max(h.hit_at) as last_hit from public.boss_hits(v_class, v_week) h group by h.student_id) g
      join public.profiles p on p.id = g.student_id),
    'hits', (select coalesce(jsonb_agg(jsonb_build_object('username', p.username, 'avatar', p.avatar,
        'avatar_color', p.avatar_color, 'is_me', p.id = v_me, 'damage', l.damage, 'source', l.source, 'at', l.hit_at)
        order by l.hit_at desc, p.id), '[]')
      from (select * from public.boss_hits(v_class, v_week) h order by h.hit_at desc, h.student_id limit 6) l
      join public.profiles p on p.id = l.student_id),
    'wins', (select coalesce(jsonb_agg(jsonb_build_object('week', w.week, 'won_at', w.won_at) order by w.week desc), '[]')
      from public.class_boss_wins w where w.class_id = v_class),
    'escaped', exists (select 1 from public.class_details d where d.class_id = v_class and d.boss_since < v_week)
      and exists (select 1 from public.boss_hits(v_class, v_week - 7))
      and not exists (select 1 from public.class_boss_wins w where w.class_id = v_class and w.week = v_week - 7)
  );
end;
$$;

create or replace function public.set_boss_level(p_class uuid, p_level text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_class(p_class);
  if p_level is null or p_level not in ('off', 'easy', 'normal', 'hard') then
    raise exception 'Please choose one of the levels.';
  end if;
  update public.class_details set boss_level = p_level where class_id = p_class;
end;
$$;

revoke all on function public.boss_week(), public.boss_hits(uuid, date), public.boss_health(uuid),
  public.settle_boss(uuid), public.hit_boss() from public, anon, authenticated;
revoke all on function public.class_boss(uuid), public.set_boss_level(uuid, text) from public, anon;
grant execute on function public.class_boss(uuid), public.set_boss_level(uuid, text) to authenticated;

commit;

select c.class_name, d.boss_level as boss, public.boss_health(c.id) as health,
  (select coalesce(sum(h.damage), 0) from public.boss_hits(c.id, public.boss_week()) h) as damage_this_week
from public.classes c join public.class_details d on d.class_id = c.id
where public.class_is_open(c.id)
order by c.class_name;
