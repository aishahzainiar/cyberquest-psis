import { createClient } from '@supabase/supabase-js'

export function describeSignUpError(error) {
  // Supabase hides the cause when the profile trigger fails; a repeated ID is the usual one.
  if (/database error/i.test(error.message)) {
    return 'Could not create your account. Your student or staff ID may already be registered.'
  }
  return error.message
}

// Makes an account for somebody else. A client of its own, so that the admin stays logged in. Answers the id.
export async function createAccount({ email, password, full_name, user_id_number }) {
  const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'cyberquest-new-account' },
  })
  const { data, error } = await client.auth.signUp({ email, password, options: { data: { full_name, user_id_number } } })
  if (error) throw new Error(/already registered/i.test(error.message) ? 'This email address is already in use.' : describeSignUpError(error))
  // With "Confirm email" on, Supabase answers a repeated email with a user that has no identities.
  if (data.user?.identities?.length === 0) throw new Error('This email address is already in use.')
  if (data.session) await client.auth.signOut({ scope: 'local' })
  return data.user.id
}

// Without letters and numbers that look the same, because people copy it by hand.
export function makePassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const numbers = crypto.getRandomValues(new Uint32Array(10))
  return Array.from(numbers, (number) => letters[number % letters.length]).join('')
}
