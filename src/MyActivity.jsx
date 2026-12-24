import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ACTIVITIES, fetchReport, logOfAll } from './lib/reports'
import { AttemptTable } from './ClassReport'
import './ManageClasses.css'
import './Reports.css'

const ROWS = 50

// Every attempt of the person who is logged in, with its date and time. Everybody sees only their own.
export default function MyActivity() {
  const { profile } = useOutletContext()
  const [loaded, setLoaded] = useState(null)
  const [filter, setFilter] = useState('all')
  const [rows, setRows] = useState(ROWS)

  useEffect(() => {
    let mounted = true
    fetchReport('my_attempts').then((result) => { if (mounted) setLoaded(result) })
    return () => { mounted = false }
  }, [profile.id])

  // Attempts are counted again in every class.
  const all = logOfAll((loaded?.data ?? []).map((item) => ({ name: item.class, attempts: item.attempts })))
  const kinds = ACTIVITIES.filter(({ id }) => all.some(({ activity }) => activity.id === id))
  const list = filter === 'all' ? all : all.filter(({ activity }) => activity.id === filter)
  const choose = (id) => { setFilter(id); setRows(ROWS) }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>My Activity 🕒</h1>
          <p>The date and time of every attempt. You can try as many times as you like.</p>
        </div>
      </header>

      {!loaded && <p className="class-empty">Loading your activity...</p>}
      {loaded?.error && <div className="class-message error" role="alert">{loaded.error}</div>}
      {loaded?.data && all.length === 0 && <p className="class-empty">No activity yet. Open a chapter, a lab or a game to start!</p>}
      {all.length > 0 && (
        <>
          <div className="class-actions report-choices" role="group" aria-label="Activity">
            <button type="button" className="class-btn" aria-pressed={filter === 'all'} onClick={() => choose('all')}>All</button>
            {kinds.map(({ id, icon, name }) => <button type="button" className="class-btn" key={id} aria-pressed={filter === id} onClick={() => choose(id)}>{icon} {name}</button>)}
          </div>
          <AttemptTable list={list.slice(0, rows)} classes={profile.role === 'student' && loaded.data.length > 1} />
          {list.length > rows && <p><button type="button" className="class-btn" onClick={() => setRows(rows + ROWS)}>Show More</button></p>}
        </>
      )}
    </>
  )
}
