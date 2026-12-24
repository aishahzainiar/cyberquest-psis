import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { bossOf } from './bosses'
import { fetchBoss, healthLeft } from './lib/boss'
import { fetchRewards, REWARDS_CHANGED } from './lib/rewards'
import { playSound } from './lib/sound'

// XP and the badges it unlocks are saved together, so they share one timestamp.
const badgesOf = (rewards, event) => rewards.badges.filter((badge) => badge.unlockedAt === event.created_at)
const JUST_NOW = 120000 // an older reward is shown without a sound

// Shows the XP earned for one event, and any badge that XP unlocked.
export default function RewardNotice({ studentId, eventKey }) {
  const { profile } = useAuth()
  const [rewards, setRewards] = useState(null)
  const [isNew, setIsNew] = useState(false)
  const [boss, setBoss] = useState(null) // the Class Boss that this XP has just hit

  useEffect(() => {
    let mounted = true
    window.dispatchEvent(new Event(REWARDS_CHANGED))
    fetchRewards(studentId).then((result) => {
      if (!mounted) return
      setRewards(result)
      const event = result.history?.find((row) => row.event_key === eventKey)
      const fresh = event && Math.abs(Date.now() - new Date(event.created_at)) < JUST_NOW
      setIsNew(fresh)
      if (fresh) fetchBoss().then(({ data }) => { if (mounted && data?.health && data.my_damage > 0) setBoss(data) })
      if (fresh) playSound(badgesOf(result, event).length ? 'badge' : 'coin', 1.2)
    })
    return () => { mounted = false }
  }, [studentId, eventKey])

  const event = rewards?.history?.find((row) => row.event_key === eventKey)
  if (!event) return null

  const newBadges = badgesOf(rewards, event)

  return (
    <p className="reward-notice" role="status">
      <strong>{isNew ? `⭐ ${event.xp_earned} XP earned!` : `⭐ You already have the ${event.xp_earned} XP of this step.`}</strong>
      {newBadges.map((badge) => <strong key={badge.id}>{badge.icon} Badge unlocked: {badge.badge_name}</strong>)}
      {isNew && boss && (
        <strong>
          {boss.won_at ? `🏆 ${bossOf(boss.week).name} is defeated!` : `⚔️ You hit ${bossOf(boss.week).name}! ${healthLeft(boss)} health left.`}{' '}
          <Link to="/student/boss">Class Boss →</Link>
        </strong>
      )}
      {isNew && profile?.outfit && <strong>🪙 +{event.xp_earned} coins <Link to="/student/shop">Hero Shop →</Link></strong>}
      <Link to="/student/achievements">View my badges →</Link>
    </p>
  )
}
