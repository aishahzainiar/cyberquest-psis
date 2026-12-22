-- Lets students read topics and notes, and record their own notes progress.
-- Safe to run more than once.
begin;

alter table public.topics enable row level security;
alter table public.learning_notes enable row level security;
alter table public.learning_progress enable row level security;

grant select on public.topics, public.learning_notes, public.learning_progress to authenticated;

-- mission_completed is left out on purpose, so students cannot tick off
-- missions themselves. RLS limits students to their own rows.
grant insert (student_id, topic_id, notes_completed),
      update (student_id, topic_id, notes_completed)
  on public.learning_progress to authenticated;

commit;
