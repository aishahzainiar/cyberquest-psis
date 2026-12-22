import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import Avatar from './Avatar'
import './Student.css'
import './Leaderboard.css'

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

function StudentName({ row }) {
  return <strong>{row.username || 'Secret Hero'}{row.is_me && <em>You</em>}</strong>
}

const badgeText = (count) => `${count} badge${count === 1 ? '' : 's'}`

export default function Leaderboard() {
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    supabase.rpc('class_leaderboard').then(({ data: board, error }) => {
      if (mounted) setData(error ? { error } : board)
    })
    return () => { mounted = false }
  }, [])

  const ranked = data?.rows?.filter((row) => row.xp > 0) ?? []
  const me = data?.rows?.find((row) => row.is_me)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{data?.class_name ? `CLASS ${data.class_name}` : 'STUDENT PORTAL'}</span>
          <h1>Leaderboard 🏆</h1>
          <p>The top ten heroes in your class. Learn, play and earn XP to climb!</p>
        </div>
      </header>

      {!data && <p>Loading the leaderboard...</p>}
      {data?.error && (
        <div className="student-error" role="alert">
          {data.error.code === 'PGRST202'
            ? 'The leaderboard is not ready yet. Please tell your lecturer.'
            : `Could not load the leaderboard: ${data.error.message}`}
        </div>
      )}
      {data?.rows && !data.class_name && <p>You are not in a class yet. Ask your administrator to enrol you.</p>}
      {data?.class_name && ranked.length === 0 && (
        <p>Nobody has earned XP yet. <Link className="board-link" to="/student">Be the first!</Link></p>
      )}

      {ranked.length > 0 && (
        <div className="board">
          <ol className="board-podium">
            {ranked.slice(0, 3).map((row, index) => (
              <li key={index} className={`place-${index + 1} ${row.is_me ? 'me' : ''}`}>
                <Avatar picture={row.avatar} color={row.avatar_color} size={index === 0 ? 96 : 76} />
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
                  <Avatar picture={row.avatar} color={row.avatar_color} />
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
    </>
  )
}
