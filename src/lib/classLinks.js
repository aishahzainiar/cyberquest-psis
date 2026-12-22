import { supabase } from './supabase'

// Adds users to classes; links that already exist are left alone.
export async function addClassLinks(table, userColumn, userIds, classIds) {
  const links = userIds.flatMap((userId) =>
    classIds.map((classId) => ({ [userColumn]: userId, class_id: classId }))
  )
  if (links.length === 0) return

  const { error } = await supabase
    .from(table)
    .upsert(links, { onConflict: `${userColumn},class_id`, ignoreDuplicates: true })
  if (error) throw error
}

// Makes one user's classes match exactly what is ticked in the form.
export async function setClassLinks(table, userColumn, userId, classIds, allClasses) {
  await addClassLinks(table, userColumn, [userId], classIds)

  const unticked = allClasses.map((item) => item.id).filter((id) => !classIds.includes(id))
  if (unticked.length === 0) return

  const { error } = await supabase
    .from(table)
    .delete()
    .eq(userColumn, userId)
    .in('class_id', unticked)
  if (error) throw error
}
