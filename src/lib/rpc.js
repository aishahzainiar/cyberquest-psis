import { supabase } from './supabase'

// Calls a function of supabase/lecturer_space.sql, or of another file. Answers { data, error }, with the error as a text.
export async function lecturerSpace(name, values, file = 'supabase/lecturer_space.sql') {
  const { data, error } = await supabase.rpc(name, values)
  if (!error) return { data, error: '' }
  if (error.code === '22P02') return { data: null, error: 'This page was not found.' } // a wrong address
  return {
    data: null,
    error: ['PGRST202', 'PGRST205', '42883'].includes(error.code)
      ? `This part is not in the database yet. Run ${file} in Supabase first.`
      : error.message,
  }
}
