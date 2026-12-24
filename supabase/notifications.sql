-- Inbox: notifications for every user, and tasks or messages from lecturers and admins.
-- Run xp_badges.sql and class_games.sql first. Safe to run more than once.
-- New users, new class members, homework, badges and roles are noticed by triggers. A problem in
-- a notification never stops the thing that it is about, such as creating an account.
begin;

do $$
begin
  if to_regclass('public.student_achievements') is null or to_regclass('public.game_rooms') is null
    or to_regprocedure('public.assign_homework(uuid, uuid, timestamptz)') is null then
    raise exception 'Please run xp_badges.sql and class_games.sql first, then run this file again.';
  end if;
end;
$$;

-- What a lecturer or an admin sent. Students who join a class later still get its open tasks.
create table if not exists public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  message text not null default '' check (char_length(message) <= 2000),
  due_at timestamptz,
  link text check (link ~ '^/student(/[a-z0-9./-]*)?$' and char_length(link) <= 120),
  audience text not null check (audience in ('classes', 'students', 'lecturers', 'everyone')),
  class_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists inbox_messages_sender on public.inbox_messages (sender_id, created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('welcome', 'new_users', 'role', 'class_joined', 'new_students', 'class_given', 'homework', 'badge', 'message')),
  data jsonb not null default '{}',
  message_id uuid references public.inbox_messages (id) on delete cascade,
  room_id uuid references public.game_rooms (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  hidden boolean not null default false,  -- deleted by its reader, and still counted as read for the sender
  unique (user_id, message_id),
  unique (user_id, room_id)
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);
create index if not exists notifications_message on public.notifications (message_id);
create index if not exists notifications_room on public.notifications (room_id);

-- Only the functions below read and change these tables.
alter table public.inbox_messages enable row level security;
alter table public.notifications enable row level security;
revoke all on public.inbox_messages, public.notifications from anon, authenticated;

-- ------------------------------------------------------------------ what happens by itself

-- A welcome for the new user. Admins get one notification that grows until they read it.
create or replace function public.notify_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person jsonb := jsonb_build_object('name', new.full_name, 'number', new.user_id_number);
  v_admin uuid;
begin
  insert into public.notifications (user_id, kind) values (new.id, 'welcome');
  for v_admin in select p.id from public.profiles p where p.role = 'admin' and p.id <> new.id order by p.id loop
    update public.notifications n
    set data = jsonb_build_object('people', (n.data -> 'people') || v_person), created_at = now()
    where n.id = (
      select o.id from public.notifications o
      where o.user_id = v_admin and o.kind = 'new_users' and o.read_at is null and jsonb_array_length(o.data -> 'people') < 50
      order by o.created_at desc limit 1);
    if not found then
      insert into public.notifications (user_id, kind, data)
      values (v_admin, 'new_users', jsonb_build_object('people', jsonb_build_array(v_person)));
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
  return null;
end;
$$;

create or replace function public.notify_new_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, data) values (new.id, 'role', jsonb_build_object('role', new.role));
  return null;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
  return null;
end;
$$;

-- Runs once for all the students that are enrolled together.
create or replace function public.notify_enrolled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, data)
  select a.student_id, 'class_joined', jsonb_build_object('class', c.class_name)
  from added a join public.classes c on c.id = a.class_id;

  insert into public.notifications (user_id, kind, data)
  select lc.lecturer_id, 'new_students', jsonb_build_object('class', c.class_name,
    'people', jsonb_agg(jsonb_build_object('name', p.full_name, 'number', p.user_id_number) order by p.full_name))
  from added a
  join public.classes c on c.id = a.class_id
  join public.profiles p on p.id = a.student_id
  join public.lecturer_classes lc on lc.class_id = a.class_id
  group by lc.lecturer_id, c.id, c.class_name;

  -- Homework and tasks that are still open
  insert into public.notifications (user_id, kind, room_id, data)
  select a.student_id, 'homework', r.id, jsonb_build_object('title', r.title, 'due', r.ends_at)
  from added a join public.game_rooms r on r.class_id = a.class_id and r.status = 'playing' and r.ends_at > now()
  on conflict do nothing;

  insert into public.notifications (user_id, kind, message_id)
  select distinct a.student_id, 'message', m.id
  from added a join public.inbox_messages m on m.audience = 'classes' and a.class_id = any (m.class_ids) and m.due_at > now()
  on conflict do nothing;
  return null;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
  return null;
end;
$$;

create or replace function public.notify_class_given()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, data)
  select new.lecturer_id, 'class_given', jsonb_build_object('class', c.class_name)
  from public.classes c where c.id = new.class_id;
  return null;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
  return null;
end;
$$;

create or replace function public.notify_homework()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, room_id, data)
  select e.student_id, 'homework', new.id, jsonb_build_object('title', new.title, 'due', new.ends_at)
  from public.student_enrolments e where e.class_id = new.class_id
  on conflict do nothing;
  return null;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
  return null;
end;
$$;

-- A badge that is given again, for example after its points change, is told only once.
create or replace function public.notify_badge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, data)
  select new.student_id, 'badge', jsonb_build_object('badge', a.badge_name)
  from public.achievements a
  where a.id = new.achievement_id and not exists (
    select 1 from public.notifications n
    where n.user_id = new.student_id and n.kind = 'badge' and n.data ->> 'badge' = a.badge_name);
  return null;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
  return null;
end;
$$;

drop trigger if exists notify_new_user on public.profiles;
create trigger notify_new_user after insert on public.profiles
  for each row execute function public.notify_new_user();
drop trigger if exists notify_new_role on public.profiles;
create trigger notify_new_role after update of role on public.profiles
  for each row when (old.role is distinct from new.role) execute function public.notify_new_role();
drop trigger if exists notify_enrolled on public.student_enrolments;
create trigger notify_enrolled after insert on public.student_enrolments
  referencing new table as added for each statement execute function public.notify_enrolled();
drop trigger if exists notify_class_given on public.lecturer_classes;
create trigger notify_class_given after insert on public.lecturer_classes
  for each row when (new.lecturer_id is distinct from auth.uid()) execute function public.notify_class_given();
drop trigger if exists notify_homework on public.game_rooms;
create trigger notify_homework after insert on public.game_rooms
  for each row when (new.class_id is not null) execute function public.notify_homework();
drop trigger if exists notify_badge on public.student_achievements;
create trigger notify_badge after insert on public.student_achievements
  for each row execute function public.notify_badge();

-- ------------------------------------------------------------------ the inbox

create or replace function public.unread_notifications()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.notifications n where n.user_id = auth.uid() and n.read_at is null and not n.hidden;
$$;

-- The newest 200 notifications of the caller.
create or replace function public.my_inbox()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id, 'kind', n.kind, 'data', n.data, 'at', n.created_at, 'read', n.read_at is not null,
    'message', case when m.id is not null then jsonb_build_object(
      'title', m.title, 'text', m.message, 'due', m.due_at, 'link', m.link, 'from', s.full_name, 'role', s.role) end
  ) order by n.created_at desc, n.id), '[]'::jsonb)
  from (select * from public.notifications x where x.user_id = auth.uid() and not x.hidden order by x.created_at desc, x.id limit 200) n
  left join public.inbox_messages m on m.id = n.message_id
  left join public.profiles s on s.id = m.sender_id;
$$;

-- No list means all of them.
create or replace function public.read_notifications(p_ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications n set read_at = now()
  where n.user_id = auth.uid() and n.read_at is null and (p_ids is null or n.id = any (p_ids));
$$;

create or replace function public.delete_notifications(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications n set hidden = true, read_at = coalesce(n.read_at, now())
  where n.user_id = auth.uid() and n.id = any (p_ids) and (n.message_id is not null or n.room_id is not null);
  delete from public.notifications n
  where n.user_id = auth.uid() and n.id = any (p_ids) and n.message_id is null and n.room_id is null;
$$;

-- ------------------------------------------------------------------ tasks and messages

-- Lecturers write to their own classes. Admins write to any class or to everybody.
-- Returns how many people got it.
create or replace function public.send_message(
  p_title text, p_message text, p_due timestamptz, p_link text, p_audience text, p_classes uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := (select p.role from public.profiles p where p.id = auth.uid());
  v_classes uuid[] := '{}';
  v_message uuid;
  v_count integer;
begin
  if v_role is null or v_role not in ('admin', 'lecturer') then
    raise exception 'Only lecturers and admins can send messages.';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 100 then
    raise exception 'The title must have 1 to 100 characters.';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) > 2000 then
    raise exception 'The message can have at most 2000 characters.';
  end if;
  if p_due < now() then
    raise exception 'The due time must be in the future.';
  end if;
  if p_audience is null or p_audience not in ('classes', 'students', 'lecturers', 'everyone')
    or (p_audience <> 'classes' and v_role <> 'admin') then
    raise exception 'Please choose who gets this message.';
  end if;
  if p_audience = 'classes' then
    select coalesce(array_agg(c.id), '{}') into v_classes
    from public.classes c
    where c.id = any (p_classes) and c.is_active
      and (v_role = 'admin' or exists (
        select 1 from public.lecturer_classes lc where lc.class_id = c.id and lc.lecturer_id = auth.uid()));
    if cardinality(v_classes) = 0 or exists (select 1 from unnest(p_classes) x where x <> all (v_classes)) then
      raise exception 'Please choose from your own active classes.';
    end if;
  end if;

  insert into public.inbox_messages (sender_id, title, message, due_at, link, audience, class_ids)
  values (auth.uid(), btrim(p_title), btrim(coalesce(p_message, '')), p_due, nullif(p_link, ''), p_audience, v_classes)
  returning id into v_message;

  insert into public.notifications (user_id, kind, message_id)
  select p.id, 'message', v_message
  from public.profiles p
  where p.id <> auth.uid() and case p_audience
    when 'classes' then p.role = 'student' and exists (
      select 1 from public.student_enrolments e where e.student_id = p.id and e.class_id = any (v_classes))
    when 'students' then p.role = 'student'
    when 'lecturers' then p.role = 'lecturer'
    else true end;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'Nobody would get this message yet. Check that the class has students.';
  end if;
  return v_count;
end;
$$;

-- What the caller sent, with how many people have read it.
create or replace function public.my_sent_messages()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'title', m.title, 'text', m.message, 'due', m.due_at, 'at', m.created_at, 'audience', m.audience,
    'classes', (select coalesce(jsonb_agg(c.class_name order by c.class_name), '[]'::jsonb) from public.classes c where c.id = any (m.class_ids)),
    'people', c.people, 'readers', c.readers
  ) order by m.created_at desc), '[]'::jsonb)
  from (select * from public.inbox_messages x where x.sender_id = auth.uid() order by x.created_at desc limit 100) m
  cross join lateral (
    select count(*) as people, count(n.read_at) as readers from public.notifications n where n.message_id = m.id
  ) c;
$$;

-- Takes a message back from every inbox.
create or replace function public.delete_message(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.inbox_messages m where m.id = p_id and m.sender_id = auth.uid();
$$;

revoke all on function public.notify_new_user(), public.notify_new_role(), public.notify_enrolled(), public.notify_class_given(),
  public.notify_homework(), public.notify_badge() from public, anon, authenticated;
revoke all on function public.unread_notifications(), public.my_inbox(), public.read_notifications(uuid[]),
  public.delete_notifications(uuid[]), public.send_message(text, text, timestamptz, text, text, uuid[]),
  public.my_sent_messages(), public.delete_message(uuid) from public, anon;
grant execute on function public.unread_notifications(), public.my_inbox(), public.read_notifications(uuid[]),
  public.delete_notifications(uuid[]), public.send_message(text, text, timestamptz, text, text, uuid[]),
  public.my_sent_messages(), public.delete_message(uuid) to authenticated;

commit;

select 'Inbox is ready' as result, count(*) as users from public.profiles;
