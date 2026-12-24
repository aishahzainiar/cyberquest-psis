import { useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'

// Keeps the time when a student opens notes, a case study or a lab, for the reports. Shows nothing.
// kind: notes, missions, labs or sims. Without the new supabase/reports.sql the page works the same.
export default function AttemptStart({ kind, item }) {
  const { profile } = useOutletContext()
  const student = profile.role === 'student'
  useEffect(() => {
    if (student) supabase.rpc('start_activity', { p_kind: kind, p_item: item }).then(() => {})
  }, [student, kind, item])
  return null
}
