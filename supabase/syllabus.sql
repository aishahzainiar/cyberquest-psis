-- Puts everything in the order of the syllabus: 5 chapters with the subtopics 1.1 to 5.3.
-- The names of the subtopics are in src/syllabus.js. Here every note, question and lab gets
-- the number of its subtopic, and the notes are finished one subtopic at a time.
-- Run student_learning.sql, quiz.sql and xp_badges.sql first. Safe to run more than once:
-- a subtopic or an order that an admin has changed later stays.
begin;

-- The titles of the chapters.
update public.topics t set title = s.title
from (values
  (1, 'Introduction to Cybersecurity'),
  (2, 'Methods of Security Attacks'),
  (3, 'Countermeasure in Cybersecurity'),
  (4, 'Information Security Governance Principles'),
  (5, 'Information Assurance Management')
) as s (topic_number, title)
where t.topic_number = s.topic_number and t.title <> s.title;

alter table public.learning_notes add column if not exists subtopic text;
alter table public.quiz_questions add column if not exists subtopic text;
alter table if exists public.practice_questions add column if not exists subtopic text;
alter table if exists public.cyber_labs add column if not exists subtopic text;

-- Notes with the numbers of the syllabus.
update public.learning_notes n set title = s.new_title
from (values
  (2, 'Types of Malicious Code', '2.1.2 Types of Malicious Code'),
  (2, '2.3 Cyber Kill Methodology', '2.3.1 Cyber Kill Methodology Flow'),
  (3, '3.1 Levels of IT Infrastructure', '3.1.1 Levels of IT Infrastructure'),
  (3, '3.4 Protection of Physical Equipment', '3.4.1 Protection of Physical Equipment'),
  (3, '3.5 Application Security Hardening', '3.5.1 Application Security Hardening'),
  (3, '3.6 Cybersecurity and InfoSec Tools', '3.6.1 Cybersecurity and InfoSec Tools'),
  (4, '4.2 Security Procedures and Policies', '4.2.1 Security Procedures and Policies'),
  (4, '4.3 Privilege Management', '4.3.1 Privilege Management'),
  (4, '4.3 Single Sign-On (SSO)', '4.3.1 Single Sign-On (SSO)'),
  (4, '4.3 Auditing', '4.3.1 Auditing')
) as s (topic_number, old_title, new_title), public.topics t
where t.topic_number = s.topic_number and n.topic_id = t.id and n.title = s.old_title;

-- Two parts of the syllabus that the notes did not have yet.
update public.learning_notes n set content = replace(n.content,
  '• Controls: hash functions (SHA-256), checksums, database constraints',
  '• Controls: encryption, hash functions (SHA-256), checksums, database constraints, recovery testing' || E'\n'
  || '• Recovery testing: restore a backup regularly to prove that the data comes back complete and unchanged')
where n.title = '1.1.2 Goals of Information Security' and n.content not ilike '%recovery testing%';

update public.learning_notes n set content = replace(n.content, E'\n\nPROTECTION\n',
  E'\n\nPHISHING TOOLS\n'
  || E'Attackers use ready-made kits, so even a beginner can copy a real login page. Security teams use similar tools, with permission, to train staff.\n'
  || E'• Phishing kits: ready-made copies of real websites that collect the passwords that victims type\n'
  || E'• Phishing simulation tools: send harmless test emails, so that an organization learns who needs more training (example: Gophish)\n'
  || E'• Anti-phishing tools: warn about dangerous websites and emails, such as browser warnings and email filters'
  || E'\n\nPROTECTION\n')
where n.title = '2.2.2 Computer-based Social Engineering: Phishing' and n.content not ilike '%phishing tools%';

-- An item without a subtopic gets the one in its title, or else the first one of its chapter.
create or replace function public.set_subtopic()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chapter text;
begin
  select t.topic_number::text into v_chapter from public.topics t where t.id = new.topic_id;
  if new.subtopic is null then
    new.subtopic := substring(to_jsonb(new) ->> 'title' from '^\s*(\d+\.\d+)');
    if new.subtopic is null or split_part(new.subtopic, '.', 1) <> v_chapter then
      new.subtopic := v_chapter || '.1';
    end if;
  elsif new.subtopic !~ '^\d+\.\d+$' or split_part(new.subtopic, '.', 1) <> v_chapter then
    raise exception 'Please choose a subtopic of chapter %.', v_chapter;
  end if;
  return new;
end;
$$;
revoke all on function public.set_subtopic() from public, anon, authenticated;

drop trigger if exists set_subtopic on public.learning_notes;
create trigger set_subtopic before insert or update of subtopic, topic_id on public.learning_notes
  for each row execute function public.set_subtopic();
drop trigger if exists set_subtopic on public.quiz_questions;
create trigger set_subtopic before insert or update of subtopic, topic_id on public.quiz_questions
  for each row execute function public.set_subtopic();
do $$
begin
  if to_regclass('public.practice_questions') is not null then
    drop trigger if exists set_subtopic on public.practice_questions;
    create trigger set_subtopic before insert or update of subtopic, topic_id on public.practice_questions
      for each row execute function public.set_subtopic();
  end if;

  if to_regclass('public.cyber_labs') is not null then
    update public.cyber_labs l set subtopic = s.subtopic, topic_number = split_part(s.subtopic, '.', 1)::integer
    from (values ('terminal', '1.1'), ('integrity', '1.1'), ('scan', '2.1'), ('firewall', '3.2'), ('ransom', '3.3'),
      ('cipher', '4.1'), ('audit', '4.1'), ('access', '4.1'), ('logs', '4.3')) as s (id, subtopic)
    where l.id = s.id and l.subtopic is null;
    update public.cyber_labs l set subtopic = l.topic_number || '.1' where l.subtopic is null;
  end if;
end;
$$;
update public.learning_notes set subtopic = null where subtopic is null; -- the trigger fills it in

-- The subtopics that somebody has finished reading.
create table if not exists public.subtopic_progress (
  student_id uuid not null references public.profiles (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  subtopic text not null,
  finished_at timestamptz not null default now(),
  primary key (student_id, topic_id, subtopic)
);
alter table public.subtopic_progress enable row level security;
revoke all on public.subtopic_progress from anon, authenticated;
grant select on public.subtopic_progress to authenticated;
drop policy if exists "Read own subtopic progress" on public.subtopic_progress;
create policy "Read own subtopic progress" on public.subtopic_progress
  for select to authenticated using (student_id = (select auth.uid()));

-- Finishes the notes of one subtopic. After the last subtopic the notes of the whole chapter
-- are finished, which gives the XP as before. Returns whether the chapter is finished.
create or replace function public.finish_subtopic(p_topic uuid, p_subtopic text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles p where p.id = v_student) then
    raise exception 'Please log in first.';
  end if;
  if not exists (
    select 1 from public.learning_notes n join public.topics t on t.id = n.topic_id
    where n.topic_id = p_topic and n.subtopic = p_subtopic and t.is_active
  ) then
    raise exception 'This subtopic has no notes.';
  end if;

  insert into public.subtopic_progress (student_id, topic_id, subtopic)
  values (v_student, p_topic, p_subtopic)
  on conflict do nothing;

  if not exists (
    select 1 from public.learning_notes n
    where n.topic_id = p_topic and not exists (
      select 1 from public.subtopic_progress s
      where s.student_id = v_student and s.topic_id = p_topic and s.subtopic = n.subtopic)
  ) then
    insert into public.learning_progress as l (student_id, topic_id, notes_completed)
    values (v_student, p_topic, true)
    on conflict (student_id, topic_id) do update set notes_completed = true
    where l.notes_completed is distinct from true;
  end if;
  return exists (select 1 from public.learning_progress l
    where l.student_id = v_student and l.topic_id = p_topic and l.notes_completed);
end;
$$;
revoke all on function public.finish_subtopic(uuid, text) from public, anon;
grant execute on function public.finish_subtopic(uuid, text) to authenticated;

notify pgrst, 'reload schema';
commit;
