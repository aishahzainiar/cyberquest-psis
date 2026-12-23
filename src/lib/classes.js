import { supabase } from './supabase'

// The active classes that this lecturer teaches. An admin can choose every active class.
export async function fetchMyClasses(profile) {
  const { data, error } = profile.role === 'admin'
    ? await supabase.from('classes').select('id, class_name, is_active').order('class_name')
    : await supabase.from('lecturer_classes').select('classes(id, class_name, is_active)').eq('lecturer_id', profile.id)
  if (error) return { error }
  const classes = profile.role === 'admin' ? data : data.map((row) => row.classes)
  return { classes: classes.filter((item) => item && item.is_active !== false).sort((a, b) => a.class_name.localeCompare(b.class_name)) }
}

// The value of a date and time box, in the time zone of this computer.
export function boxTime(date) {
  const two = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`
}

// The end of the day, one week from now.
export function nextWeek() {
  const date = new Date()
  date.setDate(date.getDate() + 7)
  date.setHours(23, 59, 0, 0)
  return boxTime(date)
}
