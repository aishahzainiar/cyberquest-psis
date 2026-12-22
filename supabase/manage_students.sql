-- Lets Manage Students enrol students in classes. Safe to run more than once.
-- RLS still allows only admins to add or remove enrolments.
begin;

alter table public.student_enrolments enable row level security;
grant select, insert, delete on public.student_enrolments to authenticated;

commit;
