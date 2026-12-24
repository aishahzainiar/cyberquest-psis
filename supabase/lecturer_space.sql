-- The space of a lecturer: register as a lecturer, My Classes (with a class code for students) and My Boards.
-- Run self_registration.sql, notifications.sql and lecturer_dashboard.sql first. Safe to run more than once.
-- Run class_sessions.sql again after running this file again.
begin;

do $$
begin
  if to_regclass('public.notifications') is null then
    raise exception 'Please run supabase/notifications.sql first, then run this file again.';
  end if;
end;
$$;

-- A code that is easy to read out: no 0, O, 1, I or L.
create or replace function public.random_code(p_length integer)
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(uuid_send(gen_random_uuid()), 0) % 31, 1), '')
  from generate_series(1, p_length);
$$;
revoke all on function public.random_code(integer) from public, anon, authenticated;

create or replace function public.clean_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- ------------------------------------------------------------------ register as a lecturer

-- One secret code for all lecturers. Without it, a student could choose "lecturer" and see the work of others.
create table if not exists public.lecturer_code (
  id boolean primary key default true check (id),
  code text not null
);
alter table public.lecturer_code enable row level security;
revoke all on public.lecturer_code from anon, authenticated;
insert into public.lecturer_code (code) values (public.random_code(8)) on conflict do nothing;

-- The admin reads the code here, or makes a new one.
create or replace function public.get_lecturer_code(p_new boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Only an admin can see the lecturer code.';
  end if;
  if p_new then update public.lecturer_code set code = public.random_code(8) where id; end if;
  return (select c.code from public.lecturer_code c);
end;
$$;

-- For the registration form, before the account is made.
create or replace function public.check_lecturer_code(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.lecturer_code c where c.code = public.clean_code(p_code));
$$;

-- Every new account gets a profile. The person registering controls the sign-up data, so
-- "lecturer" counts only with the right code. Nobody can register as an admin.
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecturer boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'lecturer';
begin
  if v_lecturer and not public.check_lecturer_code(new.raw_user_meta_data ->> 'lecturer_code') then
    raise exception 'The lecturer code is not right.';
  end if;
  insert into public.profiles (id, full_name, user_id_number, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), new.email, 'New user'),
    nullif(upper(trim(new.raw_user_meta_data ->> 'user_id_number')), ''),
    case when v_lecturer then 'lecturer' else 'student' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ------------------------------------------------------------------ my classes

-- Two lecturers, or two sessions, may use the same class name.
do $$
declare
  v_row record;
begin
  for v_row in
    select i.relname as index_name, k.conname
    from pg_catalog.pg_index x
    join pg_catalog.pg_class i on i.oid = x.indexrelid
    left join pg_catalog.pg_constraint k on k.conindid = x.indexrelid and k.contype = 'u'
    where x.indrelid = 'public.classes'::regclass and x.indisunique and not x.indisprimary
      and pg_catalog.pg_get_indexdef(x.indexrelid) ~ '\((lower\()?\(?class_name\)?(::text)?\)?\)$'
  loop
    if v_row.conname is not null then
      execute format('alter table public.classes drop constraint %I', v_row.conname);
    else
      execute format('drop index public.%I', v_row.index_name);
    end if;
  end loop;
end;
$$;

-- code: students join with it. session: also the end of the class name, such as "DIT2A · Session 1".
create table if not exists public.class_details (
  class_id uuid primary key references public.classes (id) on delete cascade,
  code text not null unique default public.random_code(6),
  session text not null default '' check (char_length(session) <= 40),
  created_at timestamptz not null default now()
);
alter table public.class_details enable row level security;
revoke all on public.class_details from anon, authenticated;

create or replace function public.add_class_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.class_details (class_id, code) values (new.id, public.random_code(6)) on conflict (class_id) do nothing;
  return null;
end;
$$;
revoke all on function public.add_class_details() from public, anon, authenticated;
drop trigger if exists add_class_details on public.classes;
create trigger add_class_details after insert on public.classes
  for each row execute function public.add_class_details();
insert into public.class_details (class_id) select c.id from public.classes c on conflict do nothing;

-- No message to lecturers about a class that they made themselves.
drop trigger if exists notify_class_given on public.lecturer_classes;
create trigger notify_class_given after insert on public.lecturer_classes
  for each row when (new.lecturer_id is distinct from auth.uid()) execute function public.notify_class_given();

-- Lecturers have the classes they made and the classes an admin gave them. Admins have every class.
create or replace function public.has_class(p_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and (p.role = 'admin' or (p.role = 'lecturer' and exists (
      select 1 from public.lecturer_classes lc where lc.class_id = p_class and lc.lecturer_id = p.id))));
$$;

create or replace function public.check_class(p_class uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_class is null or not public.has_class(p_class) then raise exception 'Please choose one of your classes.'; end if;
end;
$$;

create or replace function public.my_classes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'full_name', c.class_name, 'session', x.session, 'description', c.description, 'code', d.code,
    'name', case when x.session <> '' then left(c.class_name, -char_length(' · ' || x.session)) else c.class_name end,
    'is_active', c.is_active is not false,
    'students', (select count(*) from public.student_enrolments e where e.class_id = c.id)
  ) order by d.created_at desc, c.class_name), '[]')
  from public.classes c
  join public.class_details d on d.class_id = c.id
  -- An admin may have changed the name in Manage Classes.
  cross join lateral (select case when d.session <> '' and right(c.class_name, char_length(' · ' || d.session)) = ' · ' || d.session
    then d.session else '' end as session) x
  where exists (select 1 from public.lecturer_classes lc where lc.class_id = c.id and lc.lecturer_id = auth.uid())
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'lecturer');
$$;

-- Without p_id: a new class of the caller.
create or replace function public.save_my_class(p_id uuid, p_name text, p_session text, p_description text, p_active boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_name text := btrim(coalesce(p_name, ''));
  v_session text := btrim(coalesce(p_session, ''));
  v_full text;
begin
  if p_id is not null then
    perform public.check_class(p_id);
  elsif not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'lecturer') then
    raise exception 'Only lecturers can make their own classes.';
  end if;
  if v_name = '' then raise exception 'Please enter a class name.'; end if;
  if char_length(v_name) > 40 or char_length(v_session) > 40 then
    raise exception 'The class name and the session can have 40 letters each.';
  end if;
  v_full := v_name || case when v_session <> '' then ' · ' || v_session else '' end;
  if exists (
    select 1 from public.classes c join public.lecturer_classes lc on lc.class_id = c.id and lc.lecturer_id = auth.uid()
    where lower(c.class_name) = lower(v_full) and c.id is distinct from p_id
  ) then
    raise exception 'You already have a class with this name and session.';
  end if;

  if p_id is null then
    insert into public.classes (class_name, description, is_active)
    values (v_full, nullif(btrim(p_description), ''), true) returning id into v_id;
    insert into public.lecturer_classes (lecturer_id, class_id) values (auth.uid(), v_id);
  else
    update public.classes set class_name = v_full, description = nullif(btrim(p_description), ''), is_active = coalesce(p_active, true)
    where id = p_id;
  end if;
  update public.class_details set session = v_session where class_id = v_id;
  return v_id;
end;
$$;

-- Other records would be deleted together with the class, so a class with records can only be ended.
create or replace function public.delete_my_class(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_link record;
  v_used boolean;
begin
  perform public.check_class(p_id);
  for v_link in
    select k.conrelid::regclass::text as table_name, a.attname
    from pg_catalog.pg_constraint k
    join pg_catalog.pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.confrelid = 'public.classes'::regclass and k.conrelid not in (
      'public.lecturer_classes'::regclass, 'public.class_details'::regclass, 'public.board_classes'::regclass)
  loop
    execute format('select exists (select 1 from %s where %I = $1)', v_link.table_name, v_link.attname) into v_used using p_id;
    if v_used or exists (select 1 from public.student_enrolments e where e.class_id = p_id) then
      raise exception 'This class has students or results, so it cannot be deleted. End the class instead.';
    end if;
  end loop;
  delete from public.classes c where c.id = p_id;
end;
$$;

create or replace function public.new_class_code(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public.random_code(6);
begin
  perform public.check_class(p_id);
  update public.class_details set code = v_code where class_id = p_id;
  return v_code;
end;
$$;

create or replace function public.class_students(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.check_class(p_id);
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name, 'number', p.user_id_number,
      'joined', e.enrolled_at) order by p.full_name, p.id), '[]')
    from public.student_enrolments e join public.profiles p on p.id = e.student_id
    where e.class_id = p_id);
end;
$$;

-- Adds registered students by their student ID. Answers how many were added, and the IDs that were not found.
create or replace function public.add_class_students(p_id uuid, p_numbers text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numbers text[];
  v_added integer;
begin
  perform public.check_class(p_id);
  select coalesce(array_agg(distinct upper(btrim(n))), '{}') into v_numbers from unnest(p_numbers) n where btrim(n) <> '';
  if cardinality(v_numbers) not between 1 and 200 then raise exception 'Enter 1 to 200 student IDs.'; end if;
  insert into public.student_enrolments (student_id, class_id)
  select p.id, p_id from public.profiles p
  where p.role = 'student' and upper(p.user_id_number) = any (v_numbers)
    and not exists (select 1 from public.student_enrolments e where e.student_id = p.id and e.class_id = p_id);
  get diagnostics v_added = row_count;
  return jsonb_build_object('added', v_added, 'missing', (
    select coalesce(jsonb_agg(n order by n), '[]') from unnest(v_numbers) n
    where not exists (select 1 from public.profiles p where p.role = 'student' and upper(p.user_id_number) = n)));
end;
$$;

-- The student leaves the class. Their XP and results stay.
create or replace function public.remove_class_student(p_id uuid, p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_class(p_id);
  delete from public.student_enrolments e where e.class_id = p_id and e.student_id = p_student;
end;
$$;

-- A student joins with the code of the class. Answers its name.
create or replace function public.join_class(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class uuid;
  v_name text;
  v_active boolean;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student') then
    raise exception 'Only students can join a class.';
  end if;
  select c.id, c.class_name, c.is_active is not false into v_class, v_name, v_active
  from public.class_details d join public.classes c on c.id = d.class_id where d.code = public.clean_code(p_code);
  if v_class is null then raise exception 'There is no class with this code. Please check it with your lecturer.'; end if;
  if not v_active then raise exception 'This class has ended. Please ask your lecturer for the new code.'; end if;
  perform 1 from public.profiles p where p.id = auth.uid() for update; -- a second click waits
  if exists (select 1 from public.student_enrolments e where e.student_id = auth.uid() and e.class_id = v_class) then
    raise exception 'You are already in this class.';
  end if;
  insert into public.student_enrolments (student_id, class_id) values (auth.uid(), v_class);
  return v_name;
end;
$$;

-- ------------------------------------------------------------------ boards

-- kind: a wall of notes, columns, or a timeline. columns: [{ id, name }], for columns and timelines.
create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  kind text not null check (kind in ('wall', 'group', 'timeline')),
  theme text not null default 'space' check (theme in ('space', 'ocean', 'forest', 'sunset', 'candy', 'party')),
  icon text not null default '📍' check (char_length(icon) <= 20),
  columns jsonb not null default '[]' check (jsonb_typeof(columns) = 'array'),
  students_post boolean not null default true,
  show_names boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.board_classes (
  board_id uuid not null references public.boards (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  primary key (board_id, class_id)
);
create table if not exists public.board_posts (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  column_id text,
  title text not null default '' check (char_length(title) <= 80),
  body text not null default '' check (char_length(body) <= 1000),
  link text not null default '' check (link = '' or (link ~* '^https?://[^\s]+$' and char_length(link) <= 500)),
  color text not null default 'yellow' check (color in ('purple', 'pink', 'cyan', 'mint', 'yellow')),
  sticker text not null default '' check (char_length(sticker) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists board_posts_board on public.board_posts (board_id, created_at);
create table if not exists public.board_likes (
  post_id uuid not null references public.board_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (post_id, user_id)
);
alter table public.boards enable row level security;
alter table public.board_classes enable row level security;
alter table public.board_posts enable row level security;
alter table public.board_likes enable row level security;
revoke all on public.boards, public.board_classes, public.board_posts, public.board_likes from anon, authenticated;

-- 'manage': the owner or an admin. 'staff': another lecturer of its class. 'student': a student of its class.
create or replace function public.board_access(p_board uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.role = 'admin' or (p.role = 'lecturer' and b.owner_id = p.id) then 'manage'
    when p.role = 'lecturer' and exists (select 1 from public.board_classes k
      join public.lecturer_classes lc on lc.class_id = k.class_id where k.board_id = b.id and lc.lecturer_id = p.id) then 'staff'
    when p.role = 'student' and exists (select 1 from public.board_classes k
      join public.student_enrolments e on e.class_id = k.class_id where k.board_id = b.id and e.student_id = p.id) then 'student'
  end
  from public.boards b, public.profiles p where b.id = p_board and p.id = auth.uid();
$$;

create or replace function public.my_boards()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id, 'title', b.title, 'kind', b.kind, 'theme', b.theme, 'icon', b.icon, 'manage', a.access = 'manage',
    'mine', b.owner_id = auth.uid(), 'owner', o.full_name,
    'classes', (select coalesce(jsonb_agg(c.class_name order by c.class_name), '[]') from public.board_classes k
      join public.classes c on c.id = k.class_id where k.board_id = b.id
        and (a.access <> 'student' or exists (select 1 from public.student_enrolments e where e.class_id = c.id and e.student_id = auth.uid()))),
    'posts', (select count(*) from public.board_posts x where x.board_id = b.id)
  ) order by b.created_at desc, b.id), '[]')
  from public.boards b
  join public.profiles o on o.id = b.owner_id
  cross join lateral (select public.board_access(b.id) as access) a
  where a.access is not null;
$$;

create or replace function public.save_board(p_id uuid, p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_kind text := p_data ->> 'kind';
  v_columns jsonb := '[]';
  v_classes uuid[];
begin
  if p_id is null then
    if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('lecturer', 'admin')) then
      raise exception 'Only lecturers can make boards.';
    end if;
  elsif public.board_access(p_id) is distinct from 'manage' then
    raise exception 'This is not your board.';
  else
    select b.kind into v_kind from public.boards b where b.id = p_id for update; -- the kind stays
  end if;
  if btrim(coalesce(p_data ->> 'title', '')) = '' then raise exception 'Give the board a title.'; end if;

  if v_kind <> 'wall' then
    select coalesce(jsonb_agg(jsonb_build_object('id', c.value ->> 'id', 'name', btrim(c.value ->> 'name')) order by c.nr), '[]') into v_columns
    from jsonb_array_elements(p_data -> 'columns') with ordinality as c (value, nr);
    if jsonb_array_length(v_columns) not between 1 and 12
      or exists (select 1 from jsonb_array_elements(v_columns) c
        where coalesce(c ->> 'name', '') = '' or char_length(c ->> 'name') > 60 or coalesce(c ->> 'id', '') !~ '^[a-z0-9]{1,20}$')
      or (select count(distinct c ->> 'id') from jsonb_array_elements(v_columns) c) <> jsonb_array_length(v_columns) then
      raise exception 'Give 1 to 12 columns, each with a name.';
    end if;
    if exists (select 1 from public.board_posts x where x.board_id = p_id
      and not exists (select 1 from jsonb_array_elements(v_columns) c where c ->> 'id' = x.column_id)) then
      raise exception 'A column that you removed still has notes. Delete or move its notes first.';
    end if;
  end if;

  select coalesce(array_agg(distinct x::uuid), '{}') into v_classes from jsonb_array_elements_text(coalesce(p_data -> 'classes', '[]')) x;
  if exists (select 1 from unnest(v_classes) x where not public.has_class(x)
    and not exists (select 1 from public.board_classes k where k.board_id = p_id and k.class_id = x)) then
    raise exception 'Please choose one of your classes.';
  end if;

  if p_id is null then
    insert into public.boards (owner_id, title, kind) values (auth.uid(), btrim(p_data ->> 'title'), v_kind) returning id into v_id;
  end if;
  update public.boards set title = btrim(p_data ->> 'title'), description = btrim(coalesce(p_data ->> 'description', '')),
    theme = coalesce(p_data ->> 'theme', 'space'), icon = coalesce(p_data ->> 'icon', '📍'), columns = v_columns,
    students_post = coalesce((p_data ->> 'students_post')::boolean, true), show_names = coalesce((p_data ->> 'show_names')::boolean, true)
  where id = v_id;
  delete from public.board_classes k where k.board_id = v_id and k.class_id <> all (v_classes);
  insert into public.board_classes (board_id, class_id) select v_id, x from unnest(v_classes) x on conflict do nothing;
  return v_id;
end;
$$;

create or replace function public.delete_board(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.board_access(p_id) is distinct from 'manage' then raise exception 'This is not your board.'; end if;
  delete from public.boards b where b.id = p_id;
end;
$$;

-- A board with its notes, or null. Students see usernames only, or no names at all. Lecturers see full names.
create or replace function public.board_state(p_board uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id, 'title', b.title, 'description', b.description, 'kind', b.kind, 'theme', b.theme, 'icon', b.icon,
    'columns', b.columns, 'students_post', b.students_post, 'show_names', b.show_names, 'manage', a.access = 'manage',
    'can_post', a.access <> 'student' or b.students_post,
    'classes', case when a.access = 'manage' then (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'class_name', c.class_name) order by c.class_name), '[]')
      from public.board_classes k join public.classes c on c.id = k.class_id where k.board_id = b.id) else '[]' end,
    'posts', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', x.id, 'column_id', x.column_id, 'title', x.title, 'body', x.body, 'link', x.link, 'color', x.color, 'sticker', x.sticker,
        'at', x.created_at, 'mine', x.author_id = auth.uid(), 'by_staff', p.role <> 'student',
        'likes', (select count(*) from public.board_likes l where l.post_id = x.id),
        'liked', exists (select 1 from public.board_likes l where l.post_id = x.id and l.user_id = auth.uid())
      ) || case
        when a.access <> 'student' or p.role <> 'student' then jsonb_build_object('full_name', p.full_name, 'username', p.username, 'avatar', p.avatar, 'avatar_color', p.avatar_color)
        when b.show_names then jsonb_build_object('username', p.username, 'avatar', p.avatar, 'avatar_color', p.avatar_color)
        else '{}' end
      order by x.created_at, x.id), '[]')
      from public.board_posts x join public.profiles p on p.id = x.author_id where x.board_id = b.id))
  from public.boards b
  cross join lateral (select public.board_access(b.id) as access) a
  where b.id = p_board and a.access is not null;
$$;

-- Without p_post: a new note. Only the author can change a note.
create or replace function public.save_board_post(p_board uuid, p_post uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_board public.boards;
  v_access text := public.board_access(p_board);
  v_column text := p_data ->> 'column_id';
  v_link text := btrim(coalesce(p_data ->> 'link', ''));
begin
  select * into v_board from public.boards b where b.id = p_board for share;
  if v_access is null then raise exception 'This board was not found.'; end if;
  if v_access = 'student' and not v_board.students_post then raise exception 'This board is closed for new notes.'; end if;
  if btrim(coalesce(p_data ->> 'title', '')) = '' and btrim(coalesce(p_data ->> 'body', '')) = '' then
    raise exception 'Write something first.';
  end if;
  if v_link <> '' and v_link !~* '^https?://[^\s]+$' then raise exception 'A link starts with https://'; end if;
  if v_board.kind = 'wall' then v_column := null;
  elsif not exists (select 1 from jsonb_array_elements(v_board.columns) c where c ->> 'id' = v_column) then
    raise exception 'Please choose a column.';
  end if;

  if p_post is null then
    if (select count(*) from public.board_posts x where x.board_id = p_board and x.author_id = auth.uid()) >= 30 and v_access = 'student' then
      raise exception 'You already have 30 notes on this board.';
    end if;
    insert into public.board_posts (board_id, author_id, column_id, title, body, link, color, sticker)
    values (p_board, auth.uid(), v_column, btrim(coalesce(p_data ->> 'title', '')), btrim(coalesce(p_data ->> 'body', '')), v_link,
      coalesce(p_data ->> 'color', 'yellow'), coalesce(p_data ->> 'sticker', ''));
    return;
  end if;
  update public.board_posts x set column_id = v_column, title = btrim(coalesce(p_data ->> 'title', '')), body = btrim(coalesce(p_data ->> 'body', '')),
    link = v_link, color = coalesce(p_data ->> 'color', 'yellow'), sticker = coalesce(p_data ->> 'sticker', '')
  where x.id = p_post and x.board_id = p_board and x.author_id = auth.uid();
  if not found then raise exception 'You can change only your own notes.'; end if;
end;
$$;

-- The author deletes a note, or the owner of the board.
create or replace function public.delete_board_post(p_post uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.board_posts x where x.id = p_post
    and (public.board_access(x.board_id) = 'manage' or (x.author_id = auth.uid() and public.board_access(x.board_id) is not null));
  if not found then raise exception 'You can delete only your own notes.'; end if;
end;
$$;

create or replace function public.like_board_post(p_post uuid, p_like boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.board_posts x where x.id = p_post and public.board_access(x.board_id) is not null) then
    raise exception 'This note was not found.';
  end if;
  if p_like then
    insert into public.board_likes (post_id, user_id) values (p_post, auth.uid()) on conflict do nothing;
  else
    delete from public.board_likes l where l.post_id = p_post and l.user_id = auth.uid();
  end if;
end;
$$;

-- ------------------------------------------------------------------ who may call what

revoke all on function public.clean_code(text), public.create_profile_for_new_user(), public.has_class(uuid), public.check_class(uuid),
  public.board_access(uuid) from public, anon, authenticated;
revoke all on function public.get_lecturer_code(boolean), public.check_lecturer_code(text), public.my_classes(),
  public.save_my_class(uuid, text, text, text, boolean), public.delete_my_class(uuid), public.new_class_code(uuid),
  public.class_students(uuid), public.add_class_students(uuid, text[]), public.remove_class_student(uuid, uuid), public.join_class(text),
  public.my_boards(), public.save_board(uuid, jsonb), public.delete_board(uuid), public.board_state(uuid),
  public.save_board_post(uuid, uuid, jsonb), public.delete_board_post(uuid), public.like_board_post(uuid, boolean) from public, anon;
grant execute on function public.check_lecturer_code(text) to anon, authenticated;
grant execute on function public.get_lecturer_code(boolean), public.my_classes(),
  public.save_my_class(uuid, text, text, text, boolean), public.delete_my_class(uuid), public.new_class_code(uuid),
  public.class_students(uuid), public.add_class_students(uuid, text[]), public.remove_class_student(uuid, uuid), public.join_class(text),
  public.my_boards(), public.save_board(uuid, jsonb), public.delete_board(uuid), public.board_state(uuid),
  public.save_board_post(uuid, uuid, jsonb), public.delete_board_post(uuid), public.like_board_post(uuid, boolean) to authenticated;

commit;

-- Lets the website see the new functions straight away.
notify pgrst, 'reload schema';

select 'My Classes and My Boards are ready' as result, (select code from public.lecturer_code) as lecturer_code,
  (select count(*) from public.class_details) as classes;
