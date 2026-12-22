import { supabase } from './supabase'

// Sent to the window when a page shows newly earned XP, so the badge list looks again.
export const REWARDS_CHANGED = 'cyberquest:rewards'

const BADGE_ICONS = ['🌱', '🔍', '🧱', '🔐', '📊', '🏆']

// Every badge and the XP it needs, the easiest first.
export async function fetchBadges() {
  const { data, error } = await supabase
    .from('achievements')
    .select('id, badge_name, description, xp_requirement')
    .eq('is_active', true)
    .order('badge_order')
  if (error) return { error }
  return { data: data.map((badge, index) => ({ ...badge, icon: BADGE_ICONS[index] ?? '🏅' })) }
}

// XP and badges are given by the database. See supabase/xp_badges.sql.
export async function fetchRewards(studentId) {
  const [xp, badges, unlocked] = await Promise.all([
    supabase
      .from('xp_transactions')
      .select('id, event_key, xp_earned, description, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false }),
    fetchBadges(),
    supabase.from('student_achievements').select('achievement_id, unlocked_at').eq('student_id', studentId),
  ])
  const error = xp.error || badges.error || unlocked.error
  if (error) return { error }

  const total = xp.data.reduce((sum, row) => sum + row.xp_earned, 0)
  return {
    total,
    history: xp.data,
    badges: badges.data.map((badge) => ({
      ...badge,
      unlockedAt: unlocked.data.find((row) => row.achievement_id === badge.id)?.unlocked_at,
    })),
  }
}
