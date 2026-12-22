import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { fetchRewards, REWARDS_CHANGED } from './lib/rewards'
import LanguageSwitch from './LanguageSwitch'
import './BadgeRail.css'

function Badges({ studentId }) {
  const { pathname } = useLocation()
  const [badges, setBadges] = useState(null)

  // Looks again on every page, and when a page shows newly earned XP.
  useEffect(() => {
    let mounted = true
    const load = () => fetchRewards(studentId).then((result) => {
      if (mounted && result.badges) setBadges(result.badges)
    })
    load()
    window.addEventListener(REWARDS_CHANGED, load)
    return () => {
      mounted = false
      window.removeEventListener(REWARDS_CHANGED, load)
    }
  }, [studentId, pathname])

  const earned = badges?.filter((badge) => badge.unlockedAt) ?? []

  return (
    <aside className="badge-rail" aria-label="My badges">
      <Link to="/student/achievements">
        <strong>MY BADGES</strong>
        {badges && <small>{earned.length} of {badges.length}</small>}
        <ul>
          {earned.map((badge) => (
            <li key={badge.id} title={badge.description}>
              <i aria-hidden="true">{badge.icon}</i>
              <span>{badge.badge_name}</span>
            </li>
          ))}
        </ul>
        {badges && earned.length === 0 && <p>No badges yet. Earn XP to unlock one!</p>}
      </Link>
    </aside>
  )
}

// The page, with the badges a student has earned beside it. Lecturers and admins see only the page.
export default function BadgeRail({ children }) {
  const { user, profile } = useAuth()
  const student = user && profile?.id === user.id && profile.role === 'student'

  return (
    <div className={`page-area ${student ? 'with-badges' : ''}`}>
      <LanguageSwitch />
      {student && <Badges key={user.id} studentId={user.id} />}
      {children}
    </div>
  )
}
