import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fetchRewards } from './lib/rewards'
import XpProgress from './XpProgress'
import { dateLocale } from './lang'
import './App.css'
import './Student.css'

const formatDate = (value) =>
  new Date(value).toLocaleDateString(dateLocale('en-MY'), { day: 'numeric', month: 'short', year: 'numeric' })

export default function Achievements() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchRewards(profile.id).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [profile.id])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>My Badges 🏅</h1>
          <p>Earn XP to unlock badges. Every note, mission, quiz, lab and game counts.</p>
        </div>
      </header>

      {!data && <p>Loading your badges...</p>}
      {data?.error && <div className="student-error" role="alert">Could not load your badges: {data.error.message}</div>}

      {data?.badges && (
        <>
          <XpProgress total={data.total} badges={data.badges} />

          <div className="badge-grid">
            {data.badges.map((badge) => (
              <article className={`badge-card ${badge.unlockedAt ? '' : 'locked'}`} key={badge.id}>
                <span className="badge-icon" aria-hidden="true">{badge.icon}</span>
                <h3>{badge.badge_name}</h3>
                <p>{badge.description}</p>
                <strong>{badge.unlockedAt ? `✅ Unlocked ${formatDate(badge.unlockedAt)}` : badge.xp_requirement > 0 ? `🔒 ${badge.xp_requirement} XP` : '🔒 Locked'}</strong>
              </article>
            ))}
          </div>

          <h2 className="admin-section-title">How to Earn XP</h2>
          <ul className="xp-rules">
            <li><strong>50 XP</strong> for completing all the notes of a chapter</li>
            <li><strong>50 XP</strong> for completing a Cyber Mission</li>
            <li><strong>Up to 100 XP</strong> for each quiz. Your best score counts, so 80% gives 80 XP. Beat it to earn the difference.</li>
            <li><strong>10, 15 or 20 XP</strong> for completing a level of the Quiz Games: easy, intermediate or hard</li>
            <li><strong>40 XP</strong> for completing a Cyber Lab</li>
            <li><strong>10, 15 or 20 XP</strong> for each Tool Simulator lab: easy, intermediate or hard</li>
            <li><strong>Up to 60 XP</strong> for each Cyber Game: 2 XP for every star of your best game</li>
            <li><strong>Up to 20 XP</strong> for each class game or homework game: solve every question</li>
          </ul>

          <h2 className="admin-section-title">XP History</h2>
          {data.history.length === 0 && <p>No XP yet. Start with subtopic 1.1!</p>}
          <ul className="xp-history">
            {data.history.map((row) => (
              <li key={row.id}>
                <span>{row.description}<small>{formatDate(row.created_at)}</small></span>
                <strong>+{row.xp_earned} XP</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
