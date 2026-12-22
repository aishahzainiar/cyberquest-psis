-- Pop quizzes shown between note slides. They are practice only: no marks and
-- no XP, so students may read the answers. Safe to run more than once.
begin;

create table if not exists public.pop_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics (id) on delete cascade,
  after_note integer not null, -- shown after the note with this note_order
  question text not null,
  options jsonb not null,      -- [{"id": "A", "text": "...", "feedback": "..."}]
  correct_option text not null,
  unique (topic_id, after_note)
);

alter table public.pop_quiz_questions enable row level security;
revoke all on public.pop_quiz_questions from anon, authenticated;
grant select on public.pop_quiz_questions to authenticated;

drop policy if exists "Read pop quizzes of active topics" on public.pop_quiz_questions;
create policy "Read pop quizzes of active topics" on public.pop_quiz_questions
  for select to authenticated
  using (exists (select 1 from public.topics t where t.id = topic_id and t.is_active));

commit;
