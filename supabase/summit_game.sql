-- Signal Summit game: checks every answer, keeps the best score and gives XP.
-- Run supabase/xp_badges.sql first. Safe to run more than once.
-- XP: 2 for each star of the best game, up to 48. A better game adds only the difference.
begin;

do $$
begin
  if to_regprocedure('public.award_student_rewards(uuid)') is null then
    raise exception 'Please run supabase/xp_badges.sql first, then run this file again.';
  end if;
end;
$$;

create table if not exists public.summit_messages (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  picture text not null,
  message text not null,
  options text[] not null,        -- people, as named in src/summitPeople.js
  correct_person text not null,
  why text not null,              -- shown after the right choice
  careful text not null,          -- a hint after a wrong choice
  is_active boolean not null default true,
  check (correct_person = any (options))
);

create table if not exists public.summit_games (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  message_ids uuid[] not null,
  solved integer not null default 0,
  mistakes integer not null default 0, -- on the current level
  stars integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists summit_games_student on public.summit_games (student_id);

create table if not exists public.summit_scores (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  best_stars integer not null,
  games_finished integer not null default 1,
  last_played_at timestamptz not null default now()
);

alter table public.summit_messages enable row level security;
alter table public.summit_games enable row level security;
alter table public.summit_scores enable row level security;

-- Messages and games are used only by the functions below, so answers stay hidden.
revoke all on public.summit_messages, public.summit_games, public.summit_scores from anon, authenticated;
grant select on public.summit_scores to authenticated;

drop policy if exists "Read own or own students game scores" on public.summit_scores;
create policy "Read own or own students game scores" on public.summit_scores
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1
      from public.student_enrolments se
      join public.lecturer_classes lc on lc.class_id = se.class_id
      where se.student_id = summit_scores.student_id and lc.lecturer_id = (select auth.uid())
    )
  );

-- Starts a game with eight random messages, without their answers.
create or replace function public.start_summit_game()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_ids uuid[];
  v_game uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = v_student and p.role = 'student') then
    raise exception 'Only students can play this game.';
  end if;

  select array_agg(picked.id) into v_ids
  from (select m.id from public.summit_messages m where m.is_active order by random() limit 8) picked;
  if coalesce(cardinality(v_ids), 0) < 8 then
    raise exception 'The game needs at least 8 messages.';
  end if;

  delete from public.summit_games g where g.student_id = v_student and g.finished_at is null;
  insert into public.summit_games (student_id, message_ids) values (v_student, v_ids) returning id into v_game;

  return jsonb_build_object('game_id', v_game, 'messages', (
    select jsonb_agg(jsonb_build_object('picture', m.picture, 'text', m.message, 'options', m.options) order by i.position)
    from unnest(v_ids) with ordinality as i (id, position)
    join public.summit_messages m on m.id = i.id
  ));
end;
$$;

-- Sends the message of one level to a person. The last level saves the score and gives XP.
create or replace function public.send_summit_message(p_game_id uuid, p_level integer, p_person text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_game public.summit_games;
  v_message public.summit_messages;
  v_class uuid;
  v_best integer;
  v_paid integer;
  v_key text := 'game:summit:' || v_student || ':';
begin
  select g.* into v_game from public.summit_games g
  where g.id = p_game_id and g.student_id = v_student for update;
  if v_game.id is null then
    raise exception 'This game has ended. Please start a new one.';
  end if;

  select m.* into v_message from public.summit_messages m where m.id = v_game.message_ids[p_level];
  if v_message.id is null or p_person is null or not (p_person = any (v_message.options) or p_person = 'hacker') then
    raise exception 'Please choose one of the people on the island.';
  end if;

  -- The answer to the previous level may arrive twice when the internet is slow.
  if p_level = v_game.solved and p_person = v_message.correct_person then
    return jsonb_build_object('is_correct', true, 'feedback', v_message.why, 'stars', v_game.stars);
  end if;
  if p_level <> v_game.solved + 1 then
    raise exception 'This level is not open. Please start a new game.';
  end if;

  if p_person <> v_message.correct_person then
    update public.summit_games set mistakes = mistakes + 1 where id = v_game.id;
    return jsonb_build_object('is_correct', false, 'stars', v_game.stars, 'feedback',
      case when p_person = 'hacker'
        then 'The hacker caught your message! Check where the light goes before you send.'
        else v_message.careful end);
  end if;

  update public.summit_games
  set solved = solved + 1,
    stars = stars + greatest(1, 3 - mistakes),
    mistakes = 0,
    finished_at = case when solved + 1 = cardinality(message_ids) then now() end
  where id = v_game.id
  returning * into v_game;

  if v_game.finished_at is not null then
    perform pg_advisory_xact_lock(hashtextextended('summit' || v_student::text, 0));

    insert into public.summit_scores as s (student_id, best_stars) values (v_student, v_game.stars)
    on conflict (student_id) do update
      set best_stars = greatest(s.best_stars, excluded.best_stars),
        games_finished = s.games_finished + 1,
        last_played_at = now()
    returning s.best_stars into v_best;

    -- XP belongs to a class. Without one, it waits for the next finished game after enrolment.
    select e.class_id into v_class
    from public.student_enrolments e
    join public.classes c on c.id = e.class_id
    where e.student_id = v_student and c.is_active
    order by e.enrolled_at desc nulls last
    limit 1;

    select coalesce(sum(x.xp_earned), 0) into v_paid
    from public.xp_transactions x
    where x.student_id = v_student and starts_with(x.event_key, v_key);

    if v_class is not null and v_best * 2 > v_paid then
      insert into public.xp_transactions (student_id, class_id, source_type, event_key, xp_earned, description)
      values (v_student, v_class, 'bonus', v_key || v_game.id, v_best * 2 - v_paid,
        'Signal Summit: best game ' || v_best || ' stars');
      perform public.award_student_rewards(v_student);
    end if;
  end if;

  return jsonb_build_object('is_correct', true, 'feedback', v_message.why, 'stars', v_game.stars);
end;
$$;

revoke all on function public.start_summit_game(), public.send_summit_message(uuid, integer, text) from public, anon;
grant execute on function public.start_summit_game(), public.send_summit_message(uuid, integer, text) to authenticated;

commit;

-- Lets the website see the new tables and functions straight away.
notify pgrst, 'reload schema';
