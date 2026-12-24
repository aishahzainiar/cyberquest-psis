import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { fetchMyClasses } from './lib/classes'
import { fetchBadges } from './lib/rewards'
import Avatar from './Avatar'
import './Student.css'
import './Leaderboard.css'

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

function StudentName({ row }) {
  return <strong>{row.username || 'Secret Hero'}{row.is_me && <em>You</em>}</strong>
}

const badgeText = (count) => `${count} badge${count === 1 ? '' : 's'}`

// How much XP each badge needs. Without it the board still works, so an error shows nothing.
function BadgePoints() {
  const [badges, setBadges] = useState([])

  useEffect(() => {
    let mounted = true
    fetchBadges().then(({ data }) => { if (mounted && data) setBadges(data.filter((badge) => badge.xp_requirement > 0)) })
    return () => { mounted = false }
  }, [])

  if (badges.length === 0) return null
  return (
    <section className="board-badges">
      <h2>XP for each badge</h2>
      <ul>
        {badges.map((badge) => (
          <li key={badge.id}><i aria-hidden="true">{badge.icon}</i><strong>{badge.badge_name}</strong><b>{badge.xp_requirement} XP</b></li>
        ))}
      </ul>
    </section>
  )
}

export default function Leaderboard() {
  const { profile } = useOutletContext()
  const isStudent = profile.role === 'student'
  const [data, setData] = useState(null)
  const [classes, setClasses] = useState(null) // only lecturers and admins choose a class
  const [classId, setClassId] = useState('')

  useEffect(() => {
    if (isStudent) return
    let mounted = true
    fetchMyClasses(profile).then((mine) => {
      if (!mounted) return
      if (mine.error) setData({ error: mine.error })
      else {
        setClasses(mine.classes)
        setClassId(mine.classes[0]?.id ?? '')
      }
    })
    return () => { mounted = false }
  }, [isStudent, profile])

  useEffect(() => {
    if (!isStudent && !classId) return
    let mounted = true
    const board = isStudent ? supabase.rpc('class_leaderboard') : supabase.rpc('staff_leaderboard', { p_class: classId })
    board.then(({ data: result, error }) => {
      if (mounted) setData(error ? { error } : result)
    })
    return () => { mounted = false }
  }, [isStudent, classId])

  const ranked = data?.rows?.filter((row) => row.xp > 0) ?? []
  const me = data?.rows?.find((row) => row.is_me)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{data?.class_name ? `CLASS ${data.class_name}` : `${profile.role.toUpperCase()} PORTAL`}</span>
          <h1>Leaderboard 🏆</h1>
          <p>{isStudent ? 'The top ten heroes in your class. Learn, play and earn XP to climb!' : 'The top ten students of each class.'}</p>
        </div>
        {classes?.length > 0 && (
          <label className="board-class">
            Class
            <select value={classId} onChange={(event) => setClassId(event.target.value)}>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.class_name}</option>)}
            </select>
          </label>
        )}
      </header>

      {!data && (classes?.length === 0
        ? <p>{profile.role === 'admin' ? 'There are no active classes yet.' : 'You do not teach a class yet. Ask your administrator to assign one.'}</p>
        : <p>Loading the leaderboard...</p>)}
      {data?.error && (
        <div className="student-error" role="alert">
          {data.error.code === 'PGRST202'
            ? `The leaderboard is not ready yet. ${isStudent ? 'Please tell your lecturer.' : 'Run supabase/staff_learning.sql in Supabase first.'}`
            : `Could not load the leaderboard: ${data.error.message}`}
        </div>
      )}
      {data?.rows && !data.class_name && <p>You have no open class now. Join one in My Dashboard.</p>}
      {data?.class_name && ranked.length === 0 && (
        <p>Nobody has earned XP yet. {isStudent && <Link className="board-link" to="/student">Be the first!</Link>}</p>
      )}

      {ranked.length > 0 && (
        <div className="board">
          <ol className="board-podium">
            {ranked.slice(0, 3).map((row, index) => (
              <li key={index} className={`place-${index + 1} ${row.is_me ? 'me' : ''}`}>
                <Avatar picture={row.avatar} color={row.avatar_color} outfit={row.outfit} size={index === 0 ? 96 : 76} />
                <StudentName row={row} />
                <div className="podium-step">
                  <span role="img" aria-label={`Rank ${row.rank}`}>{MEDALS[row.rank]}</span>
                  <b>{row.xp} XP</b>
                  <small>{badgeText(row.badges)}</small>
                </div>
              </li>
            ))}
          </ol>

          {ranked.length > 3 && (
            <ul className="board-list">
              {ranked.slice(3).map((row, index) => (
                <li key={index} className={row.is_me ? 'me' : ''}>
                  <span className="board-rank" aria-label={`Rank ${row.rank}`}>{row.rank}</span>
                  <Avatar picture={row.avatar} color={row.avatar_color} outfit={row.outfit} />
                  <StudentName row={row} />
                  <small>{badgeText(row.badges)}</small>
                  <b>{row.xp} XP</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {me?.xp === 0 && ranked.length > 0 && (
        <p>You are not on the board yet. <Link className="board-link" to="/student">Start learning to earn XP!</Link></p>
      )}
      {me && !me.username && (
        <p>Your classmates see you as &quot;Secret Hero&quot;. <Link className="board-link" to="/student/profile">Choose a username</Link></p>
      )}
      <BadgePoints />
    </>
  )
}
