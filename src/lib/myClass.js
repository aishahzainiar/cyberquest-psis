import { lecturerSpace } from './rpc'

const FILE = 'supabase/class_sessions.sql'

// The classes of a student: supabase/class_sessions.sql. Answers { data, error }, with the error as a text.
export const fetchStudentClasses = () => lecturerSpace('student_classes', undefined, FILE)

// The class that the student chose in this tab since the last login. The database keeps the current class for longer,
// but a student with two open classes must not have to guess which one that is.
const CHOSEN = 'cyberquest-class'
export const chosenClass = () => sessionStorage.getItem(CHOSEN)
export const forgetClass = () => sessionStorage.removeItem(CHOSEN)

export async function openClass(id) {
  const result = await lecturerSpace('open_class', { p_id: id }, FILE)
  if (!result.error) sessionStorage.setItem(CHOSEN, id)
  return result
}

// The class that a student learns in now. Null when none of their classes is open.
export async function fetchCurrentClass() {
  const { data, error } = await fetchStudentClasses()
  return { item: data?.find((one) => one.current) ?? null, error }
}

// How long until this time, as a text: "12 days", "5 hours" or "less than 1 hour".
export function timeTo(time) {
  const hours = Math.floor((new Date(time) - Date.now()) / 3600000)
  if (hours < 1) return 'less than 1 hour'
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'}`
  return `${Math.floor(hours / 24)} days`
}

// How much of the time between from and until has passed, in percent.
export const passedPart = (from, until) =>
  Math.min(100, Math.max(0, ((Date.now() - new Date(from)) / (new Date(until) - new Date(from))) * 100))
