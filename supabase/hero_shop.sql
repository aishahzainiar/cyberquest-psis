-- The Hero Shop. Everybody dresses up their hero with hats, capes, frames and pets.
--   * Every XP is also one coin, and a defeated Class Boss gives 30 coins more. Work done before counts too.
--   * Buying something takes coins only. XP, badges and the leaderboard never change.
--   * Lecturers and admins earn no XP, so they can wear everything.
-- The names and looks of the items are in src/heroItems.js. To change a price:
--   update public.hero_items set price = 100 where id = 'cap';
--
-- Run user_profile.sql and xp_badges.sql first, and class_boss.sql for the coins of the boss. Run this file again after
-- running any other file of this folder again, but hero_rewards.sql comes after it. Safe to run more than once.
begin;

do $$
begin
  if not exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_color') then
    raise exception 'Please run supabase/user_profile.sql first, then run this file again.';
  end if;
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

-- What the hero wears now, such as {"hat": "crown", "pet": "dragon"}.
alter table public.profiles add column if not exists outfit jsonb not null default '{}';

create table if not exists public.hero_items (
  id text primary key,
  slot text not null check (slot in ('hat', 'cape', 'frame', 'pet')),
  price integer not null check (price >= 0),
  needs_boss boolean not null default false, -- only for students whose class has defeated a boss
  position integer not null
);
create table if not exists public.hero_owned (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id text not null references public.hero_items (id),
  price integer not null, -- what it cost on that day
  bought_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
-- Coins that are not XP: hero_rewards.sql gives them for daily missions and chests.
create table if not exists public.hero_gifts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  gift_key text not null,
  coins integer not null check (coins > 0),
  day date,
  created_at timestamptz not null default now(),
  primary key (user_id, gift_key)
);
alter table public.hero_gifts enable row level security;
revoke all on public.hero_gifts from public, anon, authenticated;
alter table public.hero_items enable row level security;
alter table public.hero_owned enable row level security;
revoke all on public.hero_items, public.hero_owned from public, anon, authenticated;

-- A price that was changed later is kept.
insert into public.hero_items (id, slot, price, needs_boss, position) values
  ('cap', 'hat', 60, false, 1), ('bow', 'hat', 60, false, 2), ('graduate', 'hat', 150, false, 3),
  ('headset', 'hat', 200, false, 4), ('helmet', 'hat', 250, false, 5), ('tophat', 'hat', 350, false, 6),
  ('crown', 'hat', 1000, false, 7),
  ('red', 'cape', 80, false, 1), ('night', 'cape', 120, false, 2), ('matrix', 'cape', 200, false, 3),
  ('slayer', 'cape', 300, true, 4), ('galaxy', 'cape', 500, false, 5), ('royal', 'cape', 1200, false, 6),
  ('neon', 'frame', 100, false, 1), ('ice', 'frame', 180, false, 2), ('fire', 'frame', 400, false, 3),
  ('rainbow', 'frame', 700, false, 4), ('legend', 'frame', 1500, false, 5),
  ('chick', 'pet', 90, false, 1), ('cat', 'pet', 200, false, 2), ('ghost', 'pet', 350, false, 3),
  ('robot', 'pet', 500, false, 4), ('unicorn', 'pet', 800, false, 5), ('dragon', 'pet', 1300, false, 6)
on conflict (id) do update set slot = excluded.slot, position = excluded.position, needs_boss = excluded.needs_boss;

create or replace function public.hero_is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('lecturer', 'admin'));
$$;

create or replace function public.hero_boss_wins()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.xp_transactions x where x.student_id = auth.uid() and starts_with(x.event_key, 'boss:');
$$;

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

create or replace function public.hero_shop()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'staff', public.hero_is_staff(),
    'coins', public.hero_coins(),
    'boss_wins', public.hero_boss_wins(),
    'outfit', p.outfit,
    'items', (select jsonb_agg(jsonb_build_object('id', i.id, 'slot', i.slot, 'price', i.price, 'needs_boss', i.needs_boss,
        'owned', public.hero_is_staff() or exists (select 1 from public.hero_owned o where o.user_id = p.id and o.item_id = i.id))
        order by i.slot, i.position)
      from public.hero_items i)
  )
  from public.profiles p where p.id = auth.uid();
$$;

-- Puts one item on, or takes off what is worn there when p_item is null.
create or replace function public.wear_hero_item(p_slot text, p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if p_slot is null or p_slot not in ('hat', 'cape', 'frame', 'pet') then raise exception 'This item was not found.'; end if;
  if p_item is null then
    update public.profiles set outfit = outfit - p_slot where id = auth.uid();
  else
    if not exists (select 1 from public.hero_items i where i.id = p_item and i.slot = p_slot) then
      raise exception 'This item was not found.';
    end if;
    if not public.hero_is_staff() and not exists (
      select 1 from public.hero_owned o where o.user_id = auth.uid() and o.item_id = p_item) then
      raise exception 'Buy this item first.';
    end if;
    update public.profiles set outfit = outfit || jsonb_build_object(p_slot, p_item) where id = auth.uid();
  end if;
  return public.hero_shop();
end;
$$;

-- Buys one item and puts it on.
create or replace function public.buy_hero_item(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.hero_items;
begin
  perform 1 from public.profiles p where p.id = auth.uid() and p.role = 'student' for update; -- a second click waits
  if not found then raise exception 'Only students buy items.'; end if;
  select * into v_item from public.hero_items i where i.id = p_item;
  if not found then raise exception 'This item was not found.'; end if;
  if exists (select 1 from public.hero_owned o where o.user_id = auth.uid() and o.item_id = p_item) then
    raise exception 'You already have this item.';
  end if;
  if v_item.needs_boss and public.hero_boss_wins() = 0 then
    raise exception 'Defeat a Class Boss first to unlock this item.';
  end if;
  if public.hero_coins() < v_item.price then raise exception 'You do not have enough coins yet.'; end if;
  insert into public.hero_owned (user_id, item_id, price) values (auth.uid(), p_item, v_item.price);
  return public.wear_hero_item(v_item.slot, p_item);
end;
$$;

revoke all on function public.hero_is_staff(), public.hero_boss_wins(), public.hero_coins() from public, anon, authenticated;
revoke all on function public.hero_shop(), public.wear_hero_item(text, text), public.buy_hero_item(text) from public, anon;
grant execute on function public.hero_shop(), public.wear_hero_item(text, text), public.buy_hero_item(text) to authenticated;

-- Classmates see the outfit wherever they see the picture: leaderboard, Class Boss, class games and boards.
-- A function that shows it already is left alone.
do $$
declare
  v_row record;
  v_text text;
  v_new text;
begin
  for v_row in
    select p.oid from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and p.proname in ('class_leaderboard', 'staff_leaderboard', 'class_boss', 'host_game_room', 'play_game_room', 'board_state')
      and strpos(p.prosrc, 'avatar_color') > 0 and strpos(p.prosrc, 'outfit') = 0
  loop
    v_text := replace(pg_catalog.pg_get_functiondef(v_row.oid), E'\r', '');
    v_new := regexp_replace(v_text, '''avatar_color'', (\w+)\.avatar_color', '''avatar_color'', \1.avatar_color, ''outfit'', \1.outfit', 'g');
    v_new := regexp_replace(v_new, '(\w+)\.avatar, \1\.avatar_color,', '\1.avatar, \1.avatar_color, \1.outfit,', 'g');
    if v_new <> v_text then execute v_new; end if;
  end loop;
end;
$$;

commit;

-- Lets the website see the new column and functions straight away.
notify pgrst, 'reload schema';

select slot, count(*) as items, min(price) as cheapest, max(price) as dearest from public.hero_items group by slot order by slot;
