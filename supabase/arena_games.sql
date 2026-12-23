-- The 3D Cyber Games (see src/arena). They use the tables and functions of supabase/cyber_games.sql, so run that file first.
-- Their levels, with the answers, are not in this project. Safe to run more than once.
begin;

do $$
begin
  if to_regclass('public.cyber_game_levels') is null then
    raise exception 'Please run the Cyber Games SQL file first, then run this file again.';
  end if;
end;
$$;

insert into public.cyber_games (id, title, level_count) values
  ('comet', 'Comet Defender', 6),
  ('justice', 'Justice Comets', 6),
  ('tricks', 'Trick Hunter', 6),
  ('radar', 'Risk Radar', 6),
  ('hats', 'Hat Runner', 6),
  ('dash', 'Cyber Dash', 6),
  ('robot', 'Robot Toolbox', 6),
  ('vault', 'Vault Factory', 6),
  ('crystal', 'Crystal City', 6),
  ('lockdown', 'Lockdown', 6),
  ('antidote', 'Antidote Cannon', 8),
  ('keyshot', 'Key Launcher', 8),
  ('skybase', 'Sky Base', 6),
  ('rocket', 'Mission Rocket', 6)
on conflict (id) do update set title = excluded.title, level_count = excluded.level_count;

commit;
