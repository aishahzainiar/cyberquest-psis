// PGRST202, PGRST205 and 42P01: supabase/cyber_labs.sql has not been run yet.
export const labError = (error) => (['PGRST202', 'PGRST205', '42P01'].includes(error.code)
  ? 'The labs are not ready yet. Please tell your lecturer.'
  : `Something went wrong: ${error.message}`)
