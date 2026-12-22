import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchRewards } from './lib/rewards'

// Shows the XP earned for one event, and any badge that XP unlocked.
export default function RewardNotice({ studentId, eventKey }) {
  const [rewards, setRewards] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchRewards(studentId).then((result) => {
      if (mounted) setRewards(result)
    })
    return () => { mounted = false }
  }, [studentId, eventKey])

  const event = rewards?.history?.find((row) => row.event_key === eventKey)
  if (!event) return null

  const newBadges = event === rewards.history[0]
    ? rewards.badges.filter((badge) =>
        badge.unlockedAt && badge.xp_requirement > rewards.total - event.xp_earned && badge.xp_requirement <= rewards.total)
    : []

  return (
    <p className="reward-notice" role="status">
      <strong>⭐ {event.xp_earned} XP earned!</strong>
      {newBadges.map((badge) => <strong key={badge.id}>{badge.icon} Badge unlocked: {badge.badge_name}</strong>)}
      <Link to="/student/achievements">View my badges →</Link>
    </p>
  )
}
