-- Self-registration and Manage Lecturers. Safe to run more than once.
-- lecturer_space.sql replaces create_profile_for_new_user: run that file again after this one.
begin;

alter table public.profiles enable row level security;
alter table public.lecturer_classes enable row level security;

-- RLS still allows only admins to change profiles and assignments.
grant select, update (full_name, user_id_number, role) on public.profiles to authenticated;
grant select, insert, delete on public.lecturer_classes to authenticated;

-- Every new account gets a profile, always as a student. The role is never
-- read from the sign-up data, because the person registering controls it.
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, user_id_number, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), new.email, 'New user'),
    nullif(upper(trim(new.raw_user_meta_data ->> 'user_id_number')), ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

commit;
