import { useEffect } from 'react'
import { supabase } from './lib/supabase'

// Keeps the time when somebody opens notes, a case study or a lab, for My Activity and the reports. Shows nothing.
// kind: notes, missions, labs or sims. Without the new supabase/reports.sql the page works the same.
export default function AttemptStart({ kind, item }) {
  useEffect(() => {
    supabase.rpc('start_activity', { p_kind: kind, p_item: item }).then(() => {})
  }, [kind, item])
  return null
}
