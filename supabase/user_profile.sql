-- My Profile: username, icon, icon colour, gender and age. Safe to run more than once.
begin;

alter table public.profiles
  add column if not exists username text,
  add column if not exists avatar text,
  add column if not exists avatar_color text,
  add column if not exists gender text check (gender in ('female', 'male')),
  add column if not exists age integer check (age between 10 and 100);

-- "Ali" and "ali" count as the same username.
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- Users still cannot update profiles directly. This function changes only these
-- three columns, only for the caller, so nobody can change their own role or ID.
create or replace function public.update_my_profile(p_username text, p_avatar text, p_avatar_color text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := nullif(trim(p_username), '');
begin
  if auth.uid() is null then
    raise exception 'Please log in first.';
  end if;
  if v_username !~ '^[A-Za-z0-9_.]{3,20}$' then
    raise exception 'Username must be 3 to 20 letters, numbers, dots or underscores.';
  end if;
  if char_length(p_avatar) > 20 then
    raise exception 'Please choose an icon from the list.';
  end if;
  if p_avatar_color not in ('purple', 'pink', 'cyan', 'mint', 'yellow') then
    raise exception 'Please choose a colour from the list.';
  end if;

  update public.profiles
  set username = v_username, avatar = p_avatar, avatar_color = p_avatar_color
  where id = auth.uid();
exception
  when unique_violation then
    raise exception 'That username is already taken. Please try another one.';
end;
$$;

-- Gender and age, which the website asks before anything else.
create or replace function public.save_my_details(p_gender text, p_age integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Please log in first.';
  end if;
  if p_gender is null or p_gender not in ('female', 'male') then
    raise exception 'Please choose Female or Male.';
  end if;
  if p_age is null or p_age not between 10 and 100 then
    raise exception 'Please write your age as a number from 10 to 100.';
  end if;
  update public.profiles set gender = p_gender, age = p_age where id = auth.uid();
end;
$$;

revoke all on function public.update_my_profile(text, text, text), public.save_my_details(text, integer) from public, anon;
grant execute on function public.update_my_profile(text, text, text), public.save_my_details(text, integer) to authenticated;

commit;

-- Lets the website see the new columns and function straight away.
notify pgrst, 'reload schema';

select 'My Profile is ready, with gender and age' as result;
