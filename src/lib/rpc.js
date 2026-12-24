import { supabase } from './supabase'

// Calls a function of supabase/lecturer_space.sql. Answers { data, error }, with the error as a text.
export async function lecturerSpace(name, values) {
  const { data, error } = await supabase.rpc(name, values)
  if (!error) return { data, error: '' }
  if (error.code === '22P02') return { data: null, error: 'This page was not found.' } // a wrong address
  return {
    data: null,
    error: ['PGRST202', 'PGRST205', '42883'].includes(error.code)
      ? 'This part is not in the database yet. Run supabase/lecturer_space.sql in Supabase first.'
      : error.message,
  }
}
