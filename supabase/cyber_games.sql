-- Cyber Games: every game on the hub page except Signal Summit (see summit_game.sql).
-- Run supabase/xp_badges.sql first. Safe to run more than once.
-- XP: 2 for each star of the best play of each game. A better play adds only the difference.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

create table if not exists public.cyber_games (
  id text primary key,
  title text not null,
  level_count integer not null check (level_count > 0)
);
insert into public.cyber_games (id, title, level_count) values
  ('phish', 'Phish Lagoon', 10),
  ('tower', 'Password Tower', 8),
  ('kind', 'Kind Village', 8),
  ('river', 'Fact River', 8),
  ('roles', 'Role Detective', 8),
  ('zoo', 'Malware Zoo', 6),
  ('train', 'Kill Chain Express', 6),
  ('temple', 'Triad Temple', 6),
  ('cable', 'Cable Connect', 6),
  ('office', 'Office Hunt', 6),
  ('patrol', 'Packet Patrol', 6),
  ('wheel', 'Cipher Safe', 6),
  ('chat', 'Scam Chat', 6),
  ('gate', 'App Gatekeeper', 6),
  ('shop', 'Shield Shop', 6)
on conflict (id) do update set title = excluded.title, level_count = excluded.level_count;

-- answer is one of:
--   {"choice": "b"}                      one option
--   {"set": {"from": "note", ...}}       exactly these parts, each with a note
--   {"map": {"a": "victim", ...}}        one label for each person
create table if not exists public.cyber_game_levels (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.cyber_games (id) on delete cascade,
  code text not null,
  difficulty integer not null,
  level_data jsonb not null,
  answer jsonb not null,
  why text not null,              -- shown after the right answer
  careful text not null,          -- a hint after a wrong answer
  is_active boolean not null default true,
  unique (game_id, code)
);

create table if not exists public.cyber_game_plays (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.cyber_games (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  level_ids uuid[] not null,
  solved integer not null default 0,
  mistakes integer not null default 0, -- on the current level
  stars integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists cyber_game_plays_student on public.cyber_game_plays (student_id, game_id);

create table if not exists public.cyber_game_scores (
  student_id uuid not null references public.profiles (id) on delete cascade,
  game_id text not null references public.cyber_games (id) on delete cascade,
  best_stars integer not null,
  games_finished integer not null default 1,
  last_played_at timestamptz not null default now(),
  primary key (student_id, game_id)
);

alter table public.cyber_games enable row level security;
alter table public.cyber_game_levels enable row level security;
alter table public.cyber_game_plays enable row level security;
alter table public.cyber_game_scores enable row level security;

-- Levels and plays are used only by the functions below, so answers stay hidden.
revoke all on public.cyber_games, public.cyber_game_levels, public.cyber_game_plays, public.cyber_game_scores
  from anon, authenticated;
grant select on public.cyber_game_scores to authenticated;

drop policy if exists "Read own or own students cyber game scores" on public.cyber_game_scores;
create policy "Read own or own students cyber game scores" on public.cyber_game_scores
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1
      from public.student_enrolments se
      join public.lecturer_classes lc on lc.class_id = se.class_id
      where se.student_id = cyber_game_scores.student_id and lc.lecturer_id = (select auth.uid())
    )
  );

-- Starts a game with random levels, from easy to hard, without their answers.
create or replace function public.start_cyber_game(p_game text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_count integer;
  v_ids uuid[];
  v_play uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = v_student and p.role = 'student') then
    raise exception 'Only students can play this game.';
  end if;
  select g.level_count into v_count from public.cyber_games g where g.id = p_game;
  if v_count is null then
    raise exception 'This game is not available.';
  end if;

  select array_agg(picked.id order by picked.difficulty, picked.position) into v_ids
  from (
    select l.id, l.difficulty, random() as position
    from public.cyber_game_levels l
    where l.game_id = p_game and l.is_active
    order by position
    limit v_count
  ) picked;
  if coalesce(cardinality(v_ids), 0) < v_count then
    raise exception 'This game does not have enough levels yet.';
  end if;

  delete from public.cyber_game_plays p
  where p.student_id = v_student and p.game_id = p_game and p.finished_at is null;
  insert into public.cyber_game_plays (game_id, student_id, level_ids)
  values (p_game, v_student, v_ids) returning id into v_play;

  return jsonb_build_object('play_id', v_play, 'levels', (
    select jsonb_agg(l.level_data order by i.position)
    from unnest(v_ids) with ordinality as i (id, position)
    join public.cyber_game_levels l on l.id = i.id
  ));
end;
$$;

-- Checks the answer of one level. The last level saves the score and gives XP.
create or replace function public.answer_cyber_game(p_play_id uuid, p_level integer, p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_play public.cyber_game_plays;
  v_level public.cyber_game_levels;
  v_title text;
  v_found integer := 0; -- right parts of the answer
  v_total integer := 1;
  v_extra integer := 0; -- parts that should not be there
  v_correct boolean;
  v_class uuid;
  v_best integer;
  v_paid integer;
  v_key text;
begin
  select p.* into v_play from public.cyber_game_plays p
  where p.id = p_play_id and p.student_id = v_student for update;
  if v_play.id is null then
    raise exception 'This game has ended. Please start a new one.';
  end if;

  select l.* into v_level from public.cyber_game_levels l where l.id = v_play.level_ids[p_level];
  -- A level counts twice only when its answer is sent again because of slow internet.
  if v_level.id is null or p_level not in (v_play.solved, v_play.solved + 1) then
    raise exception 'This level is not open. Please start a new game.';
  end if;

  if v_level.answer ? 'choice' and jsonb_typeof(p_answer -> 'choice') = 'string' then
    v_found := (p_answer ->> 'choice' = v_level.answer ->> 'choice')::integer;
  elsif v_level.answer ? 'set' and jsonb_typeof(p_answer -> 'set') = 'array' then
    select count(*) into v_total from jsonb_object_keys(v_level.answer -> 'set');
    select count(*) filter (where v_level.answer -> 'set' ? s.part),
      count(*) filter (where not v_level.answer -> 'set' ? s.part)
    into v_found, v_extra
    from (select distinct e.part from jsonb_array_elements_text(p_answer -> 'set') as e (part)) s;
  elsif v_level.answer ? 'map' and jsonb_typeof(p_answer -> 'map') = 'object' then
    select count(*), count(*) filter (where p_answer -> 'map' ->> m.key = m.value)
    into v_total, v_found
    from jsonb_each_text(v_level.answer -> 'map') as m;
  else
    raise exception 'Please choose an answer first.';
  end if;
  v_correct := v_found = v_total and v_extra = 0;

  if p_level = v_play.solved and not v_correct then
    raise exception 'This level is already finished.';
  end if;

  if not v_correct then
    update public.cyber_game_plays set mistakes = mistakes + 1 where id = v_play.id;
    return jsonb_build_object('is_correct', false, 'stars', v_play.stars, 'feedback', v_level.careful,
      'found', v_found, 'total', v_total, 'extra', v_extra);
  end if;

  if p_level = v_play.solved + 1 then
    update public.cyber_game_plays
    set solved = solved + 1,
      stars = stars + greatest(1, 3 - mistakes),
      mistakes = 0,
      finished_at = case when solved + 1 = cardinality(level_ids) then now() end
    where id = v_play.id
    returning * into v_play;

    if v_play.finished_at is not null then
      perform pg_advisory_xact_lock(hashtextextended('cyber game' || v_student::text, 0));

      insert into public.cyber_game_scores as s (student_id, game_id, best_stars)
      values (v_student, v_play.game_id, v_play.stars)
      on conflict (student_id, game_id) do update
        set best_stars = greatest(s.best_stars, excluded.best_stars),
          games_finished = s.games_finished + 1,
          last_played_at = now()
      returning s.best_stars into v_best;

      -- XP belongs to a class. Without one, it waits for the next finished play after enrolment.
      select e.class_id into v_class
      from public.student_enrolments e
      join public.classes c on c.id = e.class_id
      where e.student_id = v_student and c.is_active
      order by e.enrolled_at desc nulls last
      limit 1;

      v_key := 'game:' || v_play.game_id || ':' || v_student || ':';
      select coalesce(sum(x.xp_earned), 0) into v_paid
      from public.xp_transactions x
      where x.student_id = v_student and starts_with(x.event_key, v_key);

      if v_class is not null and v_best * 2 > v_paid then
        select g.title into v_title from public.cyber_games g where g.id = v_play.game_id;
        insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
        values (v_student, v_class, 'bonus', v_key || v_play.id, v_best * 2 - v_paid,
          v_title || ': best game ' || v_best || ' stars');
        perform public.award_student_rewards(v_student);
      end if;
    end if;
  end if;

  return jsonb_build_object('is_correct', true, 'stars', v_play.stars, 'feedback', v_level.why,
    'notes', coalesce(v_level.answer -> 'set', '{}'::jsonb));
end;
$$;

revoke all on function public.start_cyber_game(text), public.answer_cyber_game(uuid, integer, jsonb) from public, anon;
grant execute on function public.start_cyber_game(text), public.answer_cyber_game(uuid, integer, jsonb) to authenticated;

commit;

-- Lets the website see the new tables and functions straight away.
notify pgrst, 'reload schema';
