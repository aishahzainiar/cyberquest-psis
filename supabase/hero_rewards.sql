-- Daily Missions, Mystery Chests and the Cyber Hero Certificate.
--   * Three small missions every day, the same for everybody: 10 coins each, and 20 coins more for all three.
--   * A streak counts the days in a row with at least one mission. Every 7 days it gives a Mystery Chest.
--   * Every completed chapter gives a Mystery Chest once: coins, or something from the Hero Shop.
--   * A student who completed every chapter in one class gets a certificate with its own number.
-- All of this gives coins only. XP, badges and the leaderboard never change.
-- Nobody has to press a button for the missions: work counts also when the student does not open the page.
--
-- Run hero_shop.sql, reports.sql and surveys.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.hero_shop()') is null then
    raise exception 'Please run supabase/hero_shop.sql first, then run this file again.';
  end if;
  if to_regprocedure('public.report_attempts(uuid, uuid)') is null then
    raise exception 'Please run supabase/reports.sql first, then run this file again.';
  end if;
  if to_regclass('public.survey_chapters') is null then
    raise exception 'Please run supabase/surveys.sql first, then run this file again.';
  end if;
end;
$$;

-- Coins that are not XP. day: only for the daily missions.
create table if not exists public.hero_gifts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  gift_key text not null,
  coins integer not null check (coins > 0),
  day date,
  created_at timestamptz not null default now(),
  primary key (user_id, gift_key)
);
create table if not exists public.hero_chests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  chest_key text not null,
  reason text not null check (reason in ('chapter', 'streak')),
  number integer not null, -- the chapter, or the days of the streak
  earned_at timestamptz not null default now(),
  opened_at timestamptz,
  prize jsonb, -- {"coins": 50} or {"slot": "hat", "item": "cap"}
  unique (user_id, chest_key)
);
create table if not exists public.hero_certificates (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  class_name text not null,
  number text not null unique,
  issued_at timestamptz not null default now()
);
-- The first day of the daily missions.
create table if not exists public.daily_start (day date primary key);
insert into public.daily_start (day)
select (now() at time zone 'Asia/Kuala_Lumpur')::date where not exists (select 1 from public.daily_start);

alter table public.hero_gifts enable row level security;
alter table public.hero_chests enable row level security;
alter table public.hero_certificates enable row level security;
alter table public.daily_start enable row level security;
revoke all on public.hero_gifts, public.hero_chests, public.hero_certificates, public.daily_start from public, anon, authenticated;

-- The same function as in hero_shop.sql, now with the coins of the missions and the chests.
create or replace function public.hero_coins()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, (select coalesce(sum(x.xp_earned), 0) from public.xp_transactions x where x.student_id = auth.uid())
    + 30 * public.hero_boss_wins()
    + (select coalesce(sum(g.coins), 0) from public.hero_gifts g where g.user_id = auth.uid())
    - (select coalesce(sum(o.price), 0) from public.hero_owned o where o.user_id = auth.uid()))::integer;
$$;

-- The three missions of a day: one to learn, one to play and a bigger one. Every mission can be done again on another
-- day, also by a student who has finished everything. 'practice' counts answers, 'any' counts different activities.
create or replace function public.daily_goals(p_day date)
returns table (slot integer, goal text, needed integer)
language sql
immutable
set search_path = ''
as $$
  select g.slot, g.goal, g.needed
  from (select p_day - date '2026-01-05' as n) d
  cross join lateral (values
    (1, case when d.n % 2 = 0 then 'notes' else 'labs' end, 1),
    (2, case when d.n / 2 % 2 = 0 then 'games' else 'practice' end, case when d.n / 2 % 2 = 0 then 1 else 5 end),
    (3, case when d.n % 3 = 0 then 'any' when d.n / 2 % 2 = 0 then 'practice' else 'games' end,
      case when d.n % 3 = 0 then 3 when d.n / 2 % 2 = 0 then 10 else 2 end)
  ) g (slot, goal, needed);
$$;

-- How far a student came with the missions of every day since the first day.
-- Notes and labs that were finished before count when the student opens them again.
create or replace function public.daily_counts(p_student uuid)
returns table (day date, slot integer, goal text, needed integer, done integer)
language sql
stable
security definer
set search_path = ''
as $$
  with work as (
    select r.kind, concat_ws('|', r.kind, r.topic, r.item) as thing, coalesce(r.max, 0) as answers,
      (case when r.finished is not null then r.finished when r.again then r.started end at time zone 'Asia/Kuala_Lumpur')::date as day
    from (select null::uuid as id union select e.class_id from public.student_enrolments e where e.student_id = p_student) c
    cross join lateral public.report_attempts(p_student, c.id) r
  ), days as (
    select x::date as day from public.daily_start s
    cross join lateral generate_series(s.day::timestamp, (now() at time zone 'Asia/Kuala_Lumpur')::date::timestamp, interval '1 day') x
  )
  select d.day, g.slot, g.goal, g.needed, least(g.needed, case g.goal
      when 'any' then (select count(distinct w.thing) from work w where w.day = d.day)
      when 'practice' then (select coalesce(sum(w.answers), 0) from work w where w.day = d.day and w.kind = 'practice')
      else (select count(*) from work w where w.day = d.day and w.kind = g.goal) end)::integer
  from days d cross join lateral public.daily_goals(d.day) g;
$$;

-- The days in a row with at least one mission done. length: how many days, last_day: the last one.
create or replace function public.daily_streaks(p_student uuid)
returns table (first_day date, last_day date, length integer)
language sql
stable
security definer
set search_path = ''
as $$
  select min(x.day), max(x.day), count(*)::integer
  from (select g.day, g.day - (row_number() over (order by g.day))::integer as run
    from (select distinct day from public.hero_gifts where user_id = p_student and day is not null) g) x
  group by x.run;
$$;

-- The chapters of a student in every class. A chapter is done after the same steps as on the website:
-- its subtopics, case study and quiz, and its surveys when they are open.
create or replace function public.chapters_done(p_student uuid)
returns table (class_id uuid, topic_number integer, title text, done boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select e.class_id, t.topic_number::integer, t.title::text,
    (exists (select 1 from public.learning_progress l where l.student_id = p_student and l.class_id = e.class_id and l.topic_id = t.id and l.notes_completed)
      or not exists (select 1 from public.learning_notes n where n.topic_id = t.id and not exists (
        select 1 from public.subtopic_progress s
        where s.student_id = p_student and s.class_id = e.class_id and s.topic_id = t.id and s.subtopic = n.subtopic)))
    and not exists (select 1 from public.missions m join public.mission_steps s on s.mission_id = m.id
      where m.topic_id = t.id and m.is_active and not exists (
        select 1 from public.mission_answers a where a.student_id = p_student and a.class_id = e.class_id and a.step_id = s.id))
    and (not exists (select 1 from public.quiz_questions q where q.topic_id = t.id and q.is_active)
      or exists (select 1 from public.quiz_attempts a
        where a.student_id = p_student and a.class_id = e.class_id and a.topic_id = t.id and a.status = 'graded'))
    and not exists (select 1 from public.survey_chapters c cross join (values ('pre'), ('post')) f (phase)
      where c.topic_id = t.id and c.is_open
        and exists (select 1 from public.survey_questions q where q.topic_id = t.id and q.is_active and q.phase in ('both', f.phase))
        and not exists (select 1 from public.survey_responses r
          where r.student_id = p_student and r.class_id = e.class_id and r.topic_id = t.id and r.phase = f.phase))
  from public.student_enrolments e
  cross join public.topics t
  where e.student_id = p_student and t.is_active and exists (select 1 from public.learning_notes n where n.topic_id = t.id);
$$;

-- Gives a student what they have earned and not received yet.
create or replace function public.settle_hero_rewards(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('hero' || p_student::text, 0));

  insert into public.hero_gifts (user_id, gift_key, coins, day)
  select p_student, 'daily:' || c.day || ':' || coalesce(c.slot::text, 'all'), case when c.slot is null then 20 else 10 end, c.day
  from public.daily_counts(p_student) c
  group by grouping sets ((c.day, c.slot), (c.day))
  having bool_and(c.done >= c.needed)
  on conflict (user_id, gift_key) do nothing;

  insert into public.hero_chests (user_id, chest_key, reason, number)
  select p_student, 'streak:' || s.first_day || ':' || n * 7, 'streak', n * 7
  from public.daily_streaks(p_student) s cross join lateral generate_series(1, s.length / 7) n
  on conflict (user_id, chest_key) do nothing;

  insert into public.hero_chests (user_id, chest_key, reason, number)
  select distinct p_student, 'chapter:' || c.topic_number, 'chapter', c.topic_number
  from public.chapters_done(p_student) c where c.done
  on conflict (user_id, chest_key) do nothing;

  if not exists (select 1 from public.hero_certificates k where k.user_id = p_student) then
    insert into public.hero_certificates (user_id, class_name, number)
    select p_student, k.class_name, 'CQ-' || to_char(now() at time zone 'Asia/Kuala_Lumpur', 'YYYY') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 8))
    from public.chapters_done(p_student) c join public.classes k on k.id = c.class_id
    group by k.id, k.class_name having bool_and(c.done)
    order by k.class_name limit 1
    on conflict do nothing;
  end if;
end;
$$;

-- Everything on the pages Daily Missions, Mystery Chests and My Certificate.
create or replace function public.hero_rewards()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_staff boolean := public.hero_is_staff();
  v_best uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = v_me) then raise exception 'Please log in first.'; end if;
  if not v_staff then perform public.settle_hero_rewards(v_me); end if;
  select c.class_id into v_best from public.chapters_done(v_me) c
  group by c.class_id order by count(*) filter (where c.done) desc, c.class_id limit 1;

  return jsonb_build_object(
    'staff', v_staff,
    'has_class', v_staff or public.my_class() is not null,
    'coins', public.hero_coins(),
    'today', v_today,
    'ends_at', (v_today + 1)::timestamp at time zone 'Asia/Kuala_Lumpur',
    'goals', (select jsonb_agg(jsonb_build_object('goal', c.goal, 'needed', c.needed, 'done', case when v_staff then 0 else c.done end) order by c.slot)
      from public.daily_counts(v_me) c where c.day = v_today),
    'streak', coalesce((select s.length from public.daily_streaks(v_me) s where s.last_day >= v_today - 1), 0),
    'best', coalesce((select max(s.length) from public.daily_streaks(v_me) s), 0),
    'week', (select jsonb_agg(jsonb_build_object('day', x::date, 'done', exists (
        select 1 from public.hero_gifts g where g.user_id = v_me and g.day = x::date)) order by x)
      from generate_series((v_today - 6)::timestamp, v_today::timestamp, interval '1 day') x),
    'chests', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'reason', h.reason, 'number', h.number,
        'opened_at', h.opened_at, 'prize', h.prize) order by h.opened_at desc nulls first, h.earned_at, h.reason, h.number), '[]')
      from public.hero_chests h where h.user_id = v_me),
    'chapters', case when v_staff or v_best is null
      then (select coalesce(jsonb_agg(jsonb_build_object('number', t.topic_number, 'title', t.title, 'done', false) order by t.topic_number), '[]')
        from public.topics t where t.is_active and exists (select 1 from public.learning_notes n where n.topic_id = t.id))
      else (select jsonb_agg(jsonb_build_object('number', c.topic_number, 'title', c.title, 'done', c.done) order by c.topic_number)
        from public.chapters_done(v_me) c where c.class_id = v_best) end,
    'name', (select p.full_name from public.profiles p where p.id = v_me),
    'certificate', (select jsonb_build_object('class_name', k.class_name, 'number', k.number, 'issued_at', k.issued_at)
      from public.hero_certificates k where k.user_id = v_me)
  );
end;
$$;

-- Opens a chest. The database chooses the prize: often coins, sometimes an item of up to 500 coins that the student
-- does not have yet.
create or replace function public.open_hero_chest(p_chest uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chest public.hero_chests;
  v_item public.hero_items;
  v_prize jsonb;
begin
  perform 1 from public.profiles p where p.id = auth.uid() for update; -- waits for a purchase, or a second click
  select * into v_chest from public.hero_chests h where h.id = p_chest and h.user_id = auth.uid();
  if not found then raise exception 'This chest was not found.'; end if;
  if v_chest.opened_at is not null then raise exception 'This chest is already open.'; end if;

  if random() < 0.4 then
    select i.* into v_item from public.hero_items i
    where i.price <= 500 and not i.needs_boss
      and not exists (select 1 from public.hero_owned o where o.user_id = auth.uid() and o.item_id = i.id)
    order by random() limit 1;
  end if;
  if v_item.id is not null then
    insert into public.hero_owned (user_id, item_id, price) values (auth.uid(), v_item.id, 0);
    v_prize := jsonb_build_object('slot', v_item.slot, 'item', v_item.id);
  else
    v_prize := jsonb_build_object('coins', 40 + 10 * floor(random() * 9)::integer);
    insert into public.hero_gifts (user_id, gift_key, coins) values (auth.uid(), 'chest:' || v_chest.id, (v_prize ->> 'coins')::integer);
  end if;
  update public.hero_chests set opened_at = now(), prize = v_prize where id = v_chest.id;
  return v_prize;
end;
$$;

revoke all on function public.hero_coins(), public.daily_goals(date), public.daily_counts(uuid), public.daily_streaks(uuid), public.chapters_done(uuid),
  public.settle_hero_rewards(uuid) from public, anon, authenticated;
revoke all on function public.hero_rewards(), public.open_hero_chest(uuid) from public, anon;
grant execute on function public.hero_rewards(), public.open_hero_chest(uuid) to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select g.slot as mission, g.goal, g.needed from public.daily_goals((now() at time zone 'Asia/Kuala_Lumpur')::date) g order by g.slot;
