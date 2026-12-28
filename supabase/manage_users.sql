-- Manage Students, Manage Lecturers and Manage Admins: every detail of an account, a new password, and deleting it.
-- Needs user_profile.sql and self_registration.sql. Safe to run more than once.
begin;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_attribute a
    where a.attrelid = 'public.profiles'::regclass and a.attname = 'gender' and not a.attisdropped) then
    raise exception 'Please run user_profile.sql first, then run this file again.';
  end if;
end;
$$;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Stops everybody who is not an admin. Every function below calls it first.
create or replace function public.check_admin()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' for share;
  if not found then
    raise exception 'Only admins can manage the users.';
  end if;
end;
$$;

-- All accounts with their classes, as one list.
create or replace function public.admin_users()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'role', p.role, 'full_name', p.full_name, 'user_id_number', p.user_id_number,
      'email', u.email, 'gender', p.gender, 'age', p.age,
      'student_classes', coalesce((select jsonb_agg(e.class_id) from public.student_enrolments e where e.student_id = p.id), '[]'),
      'lecturer_classes', coalesce((select jsonb_agg(l.class_id) from public.lecturer_classes l where l.lecturer_id = p.id), '[]')
    ) order by lower(p.full_name), p.id), '[]')
    from public.profiles p
    left join auth.users u on u.id = p.id
  );
end;
$$;

-- Changes the details of an account. An empty gender or age is asked when the user logs in.
create or replace function public.admin_save_user(
  p_id uuid, p_full_name text, p_number text, p_email text, p_role text, p_gender text, p_age integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(trim(p_full_name), '');
  v_number text := nullif(upper(trim(p_number)), '');
  v_email text := lower(trim(p_email));
  v_role text;
begin
  perform public.check_admin();
  select p.role into v_role from public.profiles p where p.id = p_id for update;
  if not found then
    raise exception 'This account does not exist any more. Refresh the page.';
  end if;
  if v_name is null or v_number is null then
    raise exception 'Please enter your name and ID number.';
  end if;
  if p_role is null or p_role not in ('student', 'lecturer', 'admin') then
    raise exception 'Please choose a role from the list.';
  end if;
  -- So there is always at least one admin.
  if p_id = auth.uid() and p_role <> 'admin' then
    raise exception 'You cannot take away your own admin access.';
  end if;
  if p_gender is not null and p_gender not in ('female', 'male') then
    raise exception 'Please choose Female or Male.';
  end if;
  if p_age is not null and p_age not between 10 and 100 then
    raise exception 'Please write your age as a number from 10 to 100.';
  end if;
  if v_email is null or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please write a correct email address.';
  end if;
  if exists (select 1 from public.profiles p where p.user_id_number = v_number and p.id <> p_id) then
    raise exception 'This student or staff ID is already in use.';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email and u.id <> p_id) then
    raise exception 'This email address is already in use.';
  end if;

  update auth.users u
  set email = v_email, email_confirmed_at = coalesce(u.email_confirmed_at, now()), updated_at = now()
  where u.id = p_id and (lower(u.email) is distinct from v_email or u.email_confirmed_at is null);
  update auth.identities i
  set identity_data = i.identity_data || jsonb_build_object('email', v_email), updated_at = now()
  where i.user_id = p_id and i.provider = 'email' and i.identity_data ->> 'email' is distinct from v_email;

  update public.profiles
  set full_name = v_name, user_id_number = v_number, gender = p_gender, age = p_age
  where id = p_id;
  if v_role is distinct from p_role then
    update public.profiles set role = p_role where id = p_id;
    if p_role = 'student' then
      delete from public.lecturer_classes l where l.lecturer_id = p_id;
    end if;
  end if;
end;
$$;

-- The old password stops working, and the user is logged out everywhere.
create or replace function public.admin_reset_password(p_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_admin();
  if p_id = auth.uid() then
    raise exception 'Change your own password in My Profile.';
  end if;
  -- Supabase reads at most 72 bytes of a password.
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    raise exception 'The password must have 8 to 72 characters.';
  end if;
  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
  where id = p_id;
  if not found then
    raise exception 'This account does not exist any more. Refresh the page.';
  end if;
  delete from auth.sessions s where s.user_id = p_id;
end;
$$;

-- Deletes the account with everything that belongs to it.
create or replace function public.admin_delete_user(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_admin();
  if p_id = auth.uid() then
    raise exception 'You cannot delete your own account.';
  end if;
  delete from public.profiles p where p.id = p_id;
  delete from auth.users u where u.id = p_id;
end;
$$;

revoke all on function public.check_admin(), public.admin_users(),
  public.admin_save_user(uuid, text, text, text, text, text, integer),
  public.admin_reset_password(uuid, text), public.admin_delete_user(uuid) from public, anon, authenticated;
grant execute on function public.admin_users(),
  public.admin_save_user(uuid, text, text, text, text, text, integer),
  public.admin_reset_password(uuid, text), public.admin_delete_user(uuid) to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'Manage Users is ready: add, edit, reset password and delete' as result;
