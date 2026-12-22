-- Shows every simulator lab to students, also the labs that are still locked.
-- A locked lab shows only its card. Its data and tasks stay hidden until a lecturer or
-- admin opens the lab for the class. Run supabase/simulators.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.my_open_sims()') is null then
    raise exception 'Please run supabase/simulators.sql first, then run this file again.';
  end if;
end;
$$;

create or replace function public.sim_catalogue()
returns table (
  id text, tool text, mode text, lab_number integer, title text, tagline text, picture text,
  minutes integer, xp_reward integer, total bigint, is_open boolean, due_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.tool, l.mode, l.lab_number, l.title, l.tagline, l.picture, l.minutes, l.xp_reward,
    (select count(*) from public.sim_tasks t where t.lab_id = l.id),
    o.lab_id is not null, o.due_at
  from public.sim_labs l
  left join public.my_open_sims() o on o.lab_id = l.id
  where l.is_active
  order by l.lab_number;
$$;

revoke all on function public.sim_catalogue() from public, anon;
grant execute on function public.sim_catalogue() to authenticated;

commit;

-- Lets the website see the new function straight away.
notify pgrst, 'reload schema';

select 'Students can now see the locked simulator labs' as result;
