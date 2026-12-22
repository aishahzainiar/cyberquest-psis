-- Game Maker: lecturers and admins write a set of questions, choose a theme and
-- open a live room. Students join with a 6-digit code. Or they give the game to a class as
-- homework: each student plays alone until every question is solved, before the due time.
-- Run supabase/xp_badges.sql and supabase/user_profile.sql first. Safe to run more than once.
-- XP: up to 20 for each game, for the share of its questions that the student got right.
-- Playing the same game again adds only the difference. Theme points give no XP.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
  if to_regprocedure('public.update_my_profile(text, text, text)') is null then
    raise exception 'Please run supabase/user_profile.sql first, then run this file again.';
  end if;
end;
$$;

-- questions is a list of {"text": "...", "options": ["...", "..."], "answer": 0},
-- where answer is the position of the right option, counted from 0.
create or replace function public.valid_class_questions(p_questions jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  q jsonb;
  o jsonb;
begin
  if jsonb_typeof(p_questions) is distinct from 'array' or jsonb_array_length(p_questions) not between 1 and 50 then
    return false;
  end if;
  for q in select * from jsonb_array_elements(p_questions) loop
    if jsonb_typeof(q) is distinct from 'object'
      or jsonb_typeof(q -> 'text') is distinct from 'string'
      or char_length(btrim(q ->> 'text')) not between 1 and 500
      or jsonb_typeof(q -> 'options') is distinct from 'array'
      or jsonb_array_length(q -> 'options') not between 2 and 4
      or coalesce(q ->> 'answer', '') !~ '^[0-3]$' then
      return false;
    end if;
    if (q ->> 'answer')::integer >= jsonb_array_length(q -> 'options') then
      return false;
    end if;
    for o in select * from jsonb_array_elements(q -> 'options') loop
      if jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 200 then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

create table if not exists public.class_games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  theme text not null check (theme in ('vault', 'castle', 'galaxy', 'jungle', 'sea', 'dragon')),
  questions jsonb not null check (public.valid_class_questions(questions)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists class_games_owner on public.class_games (owner_id);

-- A room keeps its own copy of the game, so editing the game never changes a room.
create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  game_id uuid references public.class_games (id) on delete set null,
  code text not null,
  title text not null,
  theme text not null,
  questions jsonb not null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'ended')),
  boss_hp integer not null default 100,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists game_rooms_open_code on public.game_rooms (code) where status <> 'ended';
create index if not exists game_rooms_host on public.game_rooms (host_id, created_at);

-- A room with a class is homework. xp_key keeps the XP of a game together after the game is deleted.
alter table public.game_rooms
  add column if not exists class_id uuid references public.classes (id) on delete cascade,
  add column if not exists xp_key uuid;
create index if not exists game_rooms_class on public.game_rooms (class_id);

-- Questions are counted from 1 in queue, solved and missed.
create table if not exists public.game_room_players (
  room_id uuid not null references public.game_rooms (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  removed boolean not null default false,
  score integer not null default 0,
  streak integer not null default 0,
  turn integer not null default 1,             -- goes up with every answer
  queue integer[] not null,                    -- the questions to come
  solved integer[] not null default '{}',      -- each question that was answered right
  missed integer[] not null default '{}',      -- one entry for each wrong answer
  prize_ready boolean not null default false,
  news jsonb,                                  -- the last time somebody took points
  primary key (room_id, student_id)
);
create index if not exists game_room_players_student on public.game_room_players (student_id);

alter table public.class_games enable row level security;
alter table public.game_rooms enable row level security;
alter table public.game_room_players enable row level security;

create or replace function public.is_game_host()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'lecturer'));
$$;

revoke all on public.class_games, public.game_rooms, public.game_room_players from anon, authenticated;
grant select, insert, update, delete on public.class_games to authenticated;
grant select on public.game_rooms to authenticated;

drop policy if exists "Hosts manage own class games" on public.class_games;
create policy "Hosts manage own class games" on public.class_games
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_game_host()))
  with check (owner_id = (select auth.uid()) and (select public.is_game_host()));

drop policy if exists "Hosts read own rooms" on public.game_rooms;
create policy "Hosts read own rooms" on public.game_rooms
  for select to authenticated
  using (host_id = (select auth.uid()) and (select public.is_game_host()));

-- The Quiz Arena questions that fit the Game Maker, with answers. Only for hosts.
create or replace function public.class_question_bank()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_game_host() then
    raise exception 'Only lecturers and admins can use the question bank.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'topic', b.topic_number, 'topic_title', b.title, 'text', b.text, 'options', b.options, 'answer', b.answer
    ) order by b.topic_number, b.question_number), '[]'::jsonb)
    from (
      select t.topic_number, t.title, q.question_number,
        case when q.question_type = 'scenario_mcq'
          then concat_ws(' ', q.question_data ->> 'scenario', q.question_text) else q.question_text end as text,
        case when q.question_type = 'true_false' then '["True", "False"]'::jsonb else (
          select jsonb_agg(o.item -> 'text' order by o.position)
          from jsonb_array_elements(q.question_data -> 'options') with ordinality as o (item, position)
        ) end as options,
        case when q.question_type = 'true_false'
          then case when (k.correct_answer ->> 'value')::boolean then 0 else 1 end
          else (
            select o.position::integer - 1
            from jsonb_array_elements(q.question_data -> 'options') with ordinality as o (item, position)
            where o.item ->> 'id' = k.correct_answer ->> 'option'
          ) end as answer
      from public.quiz_questions q
      join public.quiz_answer_keys k on k.question_id = q.id
      join public.topics t on t.id = q.topic_id
      where q.is_active and t.is_active and q.question_type in ('mcq', 'scenario_mcq', 'true_false')
    ) b
    where b.answer is not null
  );
end;
$$;

-- Gives one student the XP of a game. Only the difference to earlier plays is added.
create or replace function public.pay_game_xp(p_room public.game_rooms, p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class uuid;
  v_key text := 'classgame:' || coalesce(p_room.xp_key, p_room.game_id, p_room.id) || ':' || p_student || ':';
  v_xp integer;
  v_paid integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('class game xp' || p_student::text, 0));
  select ceil(20.0 * cardinality(p.solved) / jsonb_array_length(p_room.questions)) into v_xp
  from public.game_room_players p
  where p.room_id = p_room.id and p.student_id = p_student and not p.removed;
  select coalesce(sum(x.xp_earned), 0) into v_paid
  from public.xp_transactions x
  where x.student_id = p_student and starts_with(x.event_key, v_key);
  select e.class_id into v_class
  from public.student_enrolments e
  join public.classes c on c.id = e.class_id
  where e.student_id = p_student and c.is_active
  order by e.enrolled_at desc nulls last
  limit 1;

  if v_class is not null and v_xp > v_paid then
    insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
    values (p_student, v_class, 'bonus', v_key || p_room.id, v_xp - v_paid,
      case when p_room.class_id is null then 'Class game: ' else 'Homework: ' end || p_room.title)
    on conflict (event_key) do nothing;
    perform public.award_student_rewards(p_student);
  end if;
end;
$$;

-- Ends a game and gives XP. Only the first caller finds the room still playing.
create or replace function public.close_game_room(p_room uuid, p_now boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
  v_student uuid;
begin
  update public.game_rooms r
  set status = 'ended', ends_at = least(r.ends_at, now())
  where r.id = p_room and r.status = 'playing' and (p_now or r.ends_at <= now())
  returning r.* into v_room;
  if v_room.id is null then
    return;
  end if;

  for v_student in
    select p.student_id from public.game_room_players p
    where p.room_id = p_room and not p.removed and cardinality(p.solved) > 0
    order by p.student_id
  loop
    perform public.pay_game_xp(v_room, v_student);
  end loop;
end;
$$;

-- What everybody in a room may see. The class fights the boss together: all damage counts.
create or replace function public.game_room_facts(p_room public.game_rooms)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_room.id, 'title', p_room.title, 'theme', p_room.theme, 'status', p_room.status,
    'question_count', jsonb_array_length(p_room.questions),
    'seconds_left', greatest(0, ceil(extract(epoch from p_room.ends_at - now())))::integer,
    'homework', p_room.class_id is not null, 'due', p_room.ends_at,
    'class_name', (select c.class_name from public.classes c where c.id = p_room.class_id),
    'player_count', count(*),
    'boss', case when p_room.theme = 'dragon' then jsonb_build_object(
      'number', coalesce(sum(p.score), 0) / p_room.boss_hp + 1,
      'hp', p_room.boss_hp,
      'left', p_room.boss_hp - coalesce(sum(p.score), 0) % p_room.boss_hp
    ) end)
  from public.game_room_players p
  where p.room_id = p_room.id and not p.removed;
$$;

-- Opens a room for one of the caller's games. An older open room of the caller is closed.
create or replace function public.open_game_room(p_game uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.class_games;
  v_old uuid;
  v_room uuid;
begin
  select g.* into v_game from public.class_games g where g.id = p_game and g.owner_id = auth.uid();
  if v_game.id is null or not public.is_game_host() then
    raise exception 'This game was not found.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('game host' || auth.uid()::text, 0));
  delete from public.game_rooms r where r.host_id = auth.uid() and r.status = 'lobby';
  for v_old in select r.id from public.game_rooms r where r.host_id = auth.uid()
    and r.status = 'playing' and r.class_id is null loop
    perform public.close_game_room(v_old, true);
  end loop;

  loop
    insert into public.game_rooms (host_id, game_id, xp_key, code, title, theme, questions)
    values (auth.uid(), v_game.id, v_game.id, (100000 + floor(random() * 900000))::integer::text,
      v_game.title, v_game.theme, v_game.questions)
    on conflict do nothing
    returning id into v_room;
    exit when v_room is not null;
  end loop;
  return v_room;
end;
$$;

-- Gives a game to a class as homework. Lecturers can choose only their own classes.
create or replace function public.assign_homework(p_game uuid, p_class uuid, p_due timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.class_games;
  v_room uuid := gen_random_uuid();
begin
  select g.* into v_game from public.class_games g where g.id = p_game and g.owner_id = auth.uid();
  if v_game.id is null or not public.is_game_host() then
    raise exception 'This game was not found.';
  end if;
  if not exists (
    select 1 from public.classes c
    where c.id = p_class and c.is_active and (
      exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
      or exists (select 1 from public.lecturer_classes lc where lc.class_id = c.id and lc.lecturer_id = auth.uid())
    )
  ) then
    raise exception 'Please choose one of your classes.';
  end if;
  if p_due is null or p_due < now() + interval '5 minutes' or p_due > now() + interval '90 days' then
    raise exception 'The due time must be from 5 minutes to 90 days from now.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('game host' || auth.uid()::text, 0));
  if exists (select 1 from public.game_rooms r
    where r.game_id = p_game and r.class_id = p_class and r.status = 'playing' and r.ends_at > now()) then
    raise exception 'This class already has this game as homework.';
  end if;

  insert into public.game_rooms (id, host_id, game_id, xp_key, class_id, code, title, theme, questions, status, ends_at, boss_hp)
  values (v_room, auth.uid(), v_game.id, v_game.id, p_class, v_room::text, v_game.title, v_game.theme, v_game.questions,
    'playing', p_due, 100 * greatest(1, (select count(*) from public.student_enrolments e where e.class_id = p_class)));
  return v_room;
end;
$$;

-- The host's screen. p_action is null (only look), 'start', 'end', 'cancel' or 'remove'.
create or replace function public.host_game_room(
  p_room uuid, p_action text default null, p_minutes integer default null, p_player uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
begin
  if not public.is_game_host()
    or not exists (select 1 from public.game_rooms r where r.id = p_room and r.host_id = auth.uid()) then
    return jsonb_build_object('status', 'closed');
  end if;

  if p_action = 'start' then
    if p_minutes is null or p_minutes not between 1 and 60 then
      raise exception 'Please choose a time from 1 to 60 minutes.';
    end if;
    if not exists (select 1 from public.game_room_players p where p.room_id = p_room and not p.removed) then
      raise exception 'Wait until a student has joined.';
    end if;
    update public.game_rooms r
    set status = 'playing', ends_at = now() + make_interval(mins => p_minutes),
      boss_hp = 100 * (select count(*) from public.game_room_players p where p.room_id = p_room and not p.removed)
    where r.id = p_room and r.status = 'lobby';
  elsif p_action = 'end' then
    perform public.close_game_room(p_room, true);
  elsif p_action = 'cancel' then
    delete from public.game_rooms r where r.id = p_room and r.status = 'lobby';
    return jsonb_build_object('status', 'closed');
  elsif p_action = 'remove' then
    update public.game_room_players p set removed = true where p.room_id = p_room and p.student_id = p_player;
  end if;

  perform public.close_game_room(p_room, false);
  select r.* into v_room from public.game_rooms r where r.id = p_room;

  return public.game_room_facts(v_room) || jsonb_build_object(
    'code', v_room.code,
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.student_id, 'name', s.username, 'full_name', s.full_name, 'number', s.user_id_number,
        'avatar', s.avatar, 'avatar_color', s.avatar_color, 'score', s.score, 'rank', s.rank,
        'solved', cardinality(s.solved), 'missed', cardinality(s.missed)
      ) order by s.score desc, s.joined_at), '[]'::jsonb)
      from (
        select p.*, u.username, u.full_name, u.user_id_number, u.avatar, u.avatar_color,
          rank() over (order by p.score desc) as rank
        from public.game_room_players p
        join public.profiles u on u.id = p.student_id
        where p.room_id = p_room and not p.removed
      ) s
    ),
    'waiting', case when v_room.class_id is not null then (
      select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'full_name', u.full_name, 'number', u.user_id_number)
        order by u.full_name), '[]'::jsonb)
      from public.student_enrolments e
      join public.profiles u on u.id = e.student_id and u.role = 'student'
      where e.class_id = v_room.class_id
        and not exists (select 1 from public.game_room_players p where p.room_id = p_room and p.student_id = u.id)
    ) end,
    'questions', case when v_room.status = 'ended' or v_room.class_id is not null then (
      select jsonb_agg(jsonb_build_object(
        'text', q.item ->> 'text',
        'answer', q.item -> 'options' ->> (q.item ->> 'answer')::integer,
        'solved', (select count(*) from public.game_room_players p
          where p.room_id = p_room and not p.removed and q.position = any (p.solved)),
        'missed', (select count(*) from public.game_room_players p, unnest(p.missed) as m (question)
          where p.room_id = p_room and not p.removed and m.question = q.position)
      ) order by q.position)
      from jsonb_array_elements(v_room.questions) with ordinality as q (item, position)
    ) end);
end;
$$;

-- The questions 1 to p_count in random order. p_last goes to the end, so it is not asked twice in a row.
create or replace function public.shuffled_questions(p_count integer, p_last integer)
returns integer[]
language sql
volatile
set search_path = ''
as $$
  select array_agg(n order by n is not distinct from p_last, random()) from generate_series(1, p_count) as n;
$$;

create or replace function public.join_game_room(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student') then
    raise exception 'Only students can join a class game.';
  end if;
  select r.* into v_room from public.game_rooms r
  where r.code = p_code and r.class_id is null and (r.status = 'lobby' or (r.status = 'playing' and r.ends_at > now()));
  if v_room.id is null then
    raise exception 'No open game has this code. Check the numbers and try again.';
  end if;
  if exists (select 1 from public.game_room_players p
    where p.room_id = v_room.id and p.student_id = auth.uid() and p.removed) then
    raise exception 'The host removed you from this game.';
  end if;

  insert into public.game_room_players (room_id, student_id, queue)
  values (v_room.id, auth.uid(), public.shuffled_questions(jsonb_array_length(v_room.questions), null))
  on conflict do nothing;
  return v_room.id;
end;
$$;

-- The homework of the caller's classes: everything open, and what was played and closed this week.
create or replace function public.my_homework()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room uuid;
begin
  for v_room in
    select r.id from public.game_rooms r
    join public.student_enrolments e on e.class_id = r.class_id and e.student_id = auth.uid()
    where r.status = 'playing' and r.ends_at <= now()
  loop
    perform public.close_game_room(v_room, false);
  end loop;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'title', r.title, 'theme', r.theme, 'due', r.ends_at, 'open', r.status = 'playing',
      'question_count', jsonb_array_length(r.questions), 'started', p.room_id is not null,
      'solved', coalesce(cardinality(p.solved), 0)
    ) order by r.status = 'playing' desc, r.ends_at), '[]'::jsonb)
    from public.game_rooms r
    join public.student_enrolments e on e.class_id = r.class_id and e.student_id = auth.uid()
    join public.profiles u on u.id = e.student_id and u.role = 'student'
    left join public.game_room_players p on p.room_id = r.id and p.student_id = auth.uid()
    where r.status = 'playing' or (p.room_id is not null and r.ends_at > now() - interval '7 days')
  );
end;
$$;

create or replace function public.start_homework(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
begin
  select r.* into v_room from public.game_rooms r
  join public.student_enrolments e on e.class_id = r.class_id and e.student_id = auth.uid()
  join public.profiles u on u.id = e.student_id and u.role = 'student'
  where r.id = p_room and r.status = 'playing' and r.ends_at > now();
  if v_room.id is null then
    raise exception 'This homework is closed.';
  end if;
  insert into public.game_room_players (room_id, student_id, queue)
  values (v_room.id, auth.uid(), public.shuffled_questions(jsonb_array_length(v_room.questions), null))
  on conflict do nothing;
end;
$$;

-- A student's screen: own score, the next question without its answer, and the top five.
create or replace function public.play_game_room(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
  v_me public.game_room_players;
begin
  select p.* into v_me from public.game_room_players p
  where p.room_id = p_room and p.student_id = auth.uid() and not p.removed;
  if v_me.room_id is null then
    return jsonb_build_object('status', 'closed');
  end if;
  perform public.close_game_room(p_room, false);
  select r.* into v_room from public.game_rooms r where r.id = p_room;

  return public.game_room_facts(v_room) || jsonb_build_object(
    'score', v_me.score, 'streak', v_me.streak, 'turn', v_me.turn, 'news', v_me.news,
    'solved', cardinality(v_me.solved), 'missed', cardinality(v_me.missed),
    'prize_ready', v_me.prize_ready,
    'event_key', 'classgame:' || coalesce(v_room.xp_key, v_room.game_id, v_room.id) || ':' || v_me.student_id || ':' || v_room.id,
    -- Homework ends for a student when every question is solved and the last prize is open.
    'status', case when v_room.class_id is not null and cardinality(v_me.queue) = 0 and not v_me.prize_ready
      then 'ended' else v_room.status end,
    'closed', v_room.status = 'ended',
    'question', case when v_room.status = 'playing' then
      (v_room.questions -> (v_me.queue[1] - 1)) - 'answer' end,
    'players', (
      select jsonb_agg(jsonb_build_object(
        'name', s.username, 'avatar', s.avatar, 'avatar_color', s.avatar_color,
        'score', s.score, 'rank', s.rank, 'is_me', s.student_id = v_me.student_id
      ) order by s.place)
      from (
        select p.student_id, p.score, u.username, u.avatar, u.avatar_color,
          rank() over (order by p.score desc) as rank,
          row_number() over (order by p.score desc, p.joined_at) as place
        from public.game_room_players p
        join public.profiles u on u.id = p.student_id
        where p.room_id = p_room and not p.removed
      ) s
      where s.place <= 5 or s.student_id = v_me.student_id
    ));
end;
$$;

-- Checks one answer. p_turn stops a slow connection from sending the same answer twice.
create or replace function public.answer_game_room(p_room uuid, p_turn integer, p_choice integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
  v_me public.game_room_players;
  v_question integer;
  v_answer integer;
  v_correct boolean;
  v_points integer := 0;
  v_race boolean;
begin
  perform public.close_game_room(p_room, false);
  select r.* into v_room from public.game_rooms r where r.id = p_room;
  select p.* into v_me from public.game_room_players p
  where p.room_id = p_room and p.student_id = auth.uid() and not p.removed for update;

  if v_me.room_id is null or v_room.status <> 'playing' or v_me.turn is distinct from p_turn or v_me.prize_ready
    or cardinality(v_me.queue) = 0 then
    return jsonb_build_object('result', null, 'state', public.play_game_room(p_room));
  end if;

  v_question := v_me.queue[1];
  v_answer := (v_room.questions -> (v_question - 1) ->> 'answer')::integer;
  v_correct := coalesce(p_choice = v_answer, false);
  v_race := v_room.theme in ('galaxy', 'jungle');

  if v_correct then
    v_me.queue := v_me.queue[2:];
    -- Live games go on until the time is over. Homework asks every question until it is right.
    if cardinality(v_me.queue) = 0 and v_room.class_id is null then
      v_me.queue := public.shuffled_questions(jsonb_array_length(v_room.questions), v_question);
    end if;
    if not v_question = any (v_me.solved) then
      v_me.solved := v_me.solved || v_question;
    end if;
    v_me.streak := v_me.streak + 1;
    if v_race then
      v_points := 10 + 2 * least(v_me.streak - 1, 5);
    end if;
  else
    -- A missed question comes back later.
    v_me.queue := v_me.queue[2:] || v_question;
    v_me.missed := v_me.missed || v_question;
    v_me.streak := 0;
  end if;

  update public.game_room_players p
  set queue = v_me.queue, solved = v_me.solved, missed = v_me.missed, streak = v_me.streak,
    score = p.score + v_points, turn = p.turn + 1, prize_ready = v_correct and not v_race
  where p.room_id = p_room and p.student_id = auth.uid();
  if v_room.class_id is not null and cardinality(v_me.queue) = 0 then
    perform public.pay_game_xp(v_room, auth.uid());
  end if;

  return jsonb_build_object(
    'result', jsonb_build_object('is_correct', v_correct, 'answer', v_answer, 'points', v_points),
    'state', public.play_game_room(p_room));
end;
$$;

-- After a right answer: one random prize. The three things to choose from are equal.
create or replace function public.open_game_prize(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.game_rooms;
  v_me public.game_room_players;
  v_other public.game_room_players;
  v_luck double precision := random();
  v_kind text := 'gain';
  v_amount integer := 0;
  v_item text;
  v_name text;
begin
  perform public.close_game_room(p_room, false);
  select r.* into v_room from public.game_rooms r where r.id = p_room;
  -- One prize at a time in a room, because a prize can change another player.
  perform pg_advisory_xact_lock(hashtextextended('game room' || p_room::text, 0));
  select p.* into v_me from public.game_room_players p
  where p.room_id = p_room and p.student_id = auth.uid() and not p.removed for update;
  if v_me.room_id is null or v_room.status <> 'playing' or not v_me.prize_ready then
    return jsonb_build_object('prize', null, 'state', public.play_game_room(p_room));
  end if;

  if v_room.theme = 'sea' then
    v_kind := 'catch';
    select c.item, c.points into v_item, v_amount
    from (values ('boot', 1, 0.10), ('fish', 10, 0.40), ('tropical', 20, 0.62), ('puffer', 35, 0.78),
      ('octopus', 50, 0.89), ('shark', 80, 0.96), ('whale', 150, 1.01)) as c (item, points, up_to)
    where v_luck < c.up_to
    order by c.up_to
    limit 1;
  elsif v_room.theme = 'dragon' then
    v_kind := case when v_luck < 0.15 then 'critical' else 'hit' end;
    v_amount := case when v_luck < 0.15 then 60 else 10 + floor(random() * 21)::integer end;
  else
    if v_luck >= 0.65 and v_luck < 0.80 then
      select p.* into v_other from public.game_room_players p
      where p.room_id = p_room and p.student_id <> v_me.student_id and not p.removed and p.score >= 10
      order by random() limit 1 for update;
    end if;
    if v_other.room_id is not null then
      v_kind := 'steal';
      v_amount := least(ceil(v_other.score * 0.25), 200);
      select u.username into v_name from public.profiles u where u.id = v_other.student_id;
      update public.game_room_players p
      set score = p.score - v_amount, news = jsonb_build_object('id', gen_random_uuid(), 'amount', v_amount,
        'name', (select u.username from public.profiles u where u.id = v_me.student_id))
      where p.room_id = p_room and p.student_id = v_other.student_id;
    elsif v_luck < 0.50 or (v_luck >= 0.65 and v_luck < 0.80) then
      v_amount := 20 + 10 * floor(random() * 9)::integer;
    elsif v_luck < 0.65 then
      v_kind := 'double';
      v_amount := least(greatest(v_me.score, 30), 300);
    elsif v_luck < 0.90 then
      v_kind := 'lose';
      v_amount := -floor(v_me.score * 0.2);
    else
      v_kind := 'nothing';
    end if;
  end if;

  update public.game_room_players p set score = p.score + v_amount, prize_ready = false
  where p.room_id = p_room and p.student_id = auth.uid();
  return jsonb_build_object(
    'prize', jsonb_build_object('kind', v_kind, 'amount', v_amount, 'item', v_item, 'name', v_name),
    'state', public.play_game_room(p_room));
end;
$$;

revoke all on function public.valid_class_questions(jsonb), public.is_game_host(), public.class_question_bank(),
  public.close_game_room(uuid, boolean), public.game_room_facts(public.game_rooms), public.open_game_room(uuid),
  public.pay_game_xp(public.game_rooms, uuid), public.assign_homework(uuid, uuid, timestamptz),
  public.my_homework(), public.start_homework(uuid),
  public.host_game_room(uuid, text, integer, uuid), public.shuffled_questions(integer, integer),
  public.join_game_room(text), public.play_game_room(uuid), public.answer_game_room(uuid, integer, integer),
  public.open_game_prize(uuid)
  from public, anon, authenticated;
grant execute on function public.valid_class_questions(jsonb), public.is_game_host(), public.class_question_bank(),
  public.assign_homework(uuid, uuid, timestamptz), public.my_homework(), public.start_homework(uuid),
  public.open_game_room(uuid), public.host_game_room(uuid, text, integer, uuid), public.join_game_room(text),
  public.play_game_room(uuid), public.answer_game_room(uuid, integer, integer), public.open_game_prize(uuid)
  to authenticated;

commit;

-- Lets the website see the new tables and functions straight away.
notify pgrst, 'reload schema';

select 'Game Maker is ready' as result, jsonb_array_length(questions) as bank_questions
from (
  select coalesce(jsonb_agg(1), '[]'::jsonb) as questions
  from public.quiz_questions q
  where q.is_active and q.question_type in ('mcq', 'scenario_mcq', 'true_false')
) b;
