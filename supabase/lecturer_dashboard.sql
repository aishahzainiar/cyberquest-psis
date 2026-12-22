-- Lets lecturers see the names and IDs of students in their own classes.
-- Read only. Safe to run more than once.
begin;

drop policy if exists "Lecturers view students in own classes" on public.profiles;
create policy "Lecturers view students in own classes"
on public.profiles
for select
to authenticated
using (
  role = 'student'
  and exists (
    select 1
    from public.student_enrolments se
    join public.lecturer_classes lc on lc.class_id = se.class_id
    where se.student_id = profiles.id
      and lc.lecturer_id = (select auth.uid())
  )
);

commit;
