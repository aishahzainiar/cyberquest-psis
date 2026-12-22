import { supabase } from './supabase'

// The best stars of one student for each game, such as { summit: 20, phish: 27 }.
// A game whose table is not in the database yet is simply left out.
export async function fetchBestStars(studentId) {
  const [summit, others] = await Promise.all([
    supabase.from('summit_scores').select('best_stars').eq('student_id', studentId).maybeSingle(),
    supabase.from('cyber_game_scores').select('game_id, best_stars').eq('student_id', studentId),
  ])
  const best = Object.fromEntries((others.data ?? []).map((row) => [row.game_id, row.best_stars]))
  if (summit.data) best.summit = summit.data.best_stars
  return best
}
