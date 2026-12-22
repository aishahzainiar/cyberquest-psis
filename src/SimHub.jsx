import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { dueText } from './classThemes'
import { pictureUrl } from './noteArt'
import { MODES, simError, TOOLS } from './simTools'
import './App.css'
import './Student.css'
import './Labs.css'
import './Sims.css'

// Every lab, open or locked. The database keeps the data and tasks of a locked lab hidden.
async function fetchLabs(studentId) {
  const [labs, answers] = await Promise.all([
    supabase.rpc('sim_catalogue'),
    supabase.from('sim_answers').select('lab_id').eq('student_id', studentId),
  ])
  const error = labs.error || answers.error
  if (error) return { error }
  return {
    labs: labs.data.map((lab) => ({ ...lab, solved: answers.data.filter((row) => row.lab_id === lab.id).length })),
  }
}

function tabNote(labs) {
  const open = labs.filter((lab) => lab.is_open)
  if (open.length === 0) return '🔒 Locked'
  return `${open.filter((lab) => lab.solved === lab.total).length} of ${open.length} open labs done`
}

export default function SimHub() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [chosen, setChosen] = useState(null)

  useEffect(() => {
    let mounted = true
    const load = () => fetchLabs(profile.id).then((result) => { if (mounted) setData(result) })
    load()
    // A lab that was just opened unlocks when the student comes back to this page.
    window.addEventListener('focus', load)
    return () => {
      mounted = false
      window.removeEventListener('focus', load)
    }
  }, [profile.id])

  const labs = data?.labs ?? []
  const tool = TOOLS.find((item) => item.id === chosen) ?? TOOLS.find((item) => labs.some((lab) => lab.is_open && lab.tool === item.id)) ?? TOOLS[0]
  const mine = labs.filter((lab) => lab.tool === tool.id)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL · 3.6 CYBERSECURITY TOOLS</span>
          <h1>Tool Simulator 🖥️</h1>
          <p>Practise with Nmap, Wireshark, Autopsy and FTK Imager, with pretend data. Nothing to install.</p>
        </div>
      </header>

      {!data && <p>Loading the simulator...</p>}
      {data?.error && <div className="student-error" role="alert">{simError(data.error)}</div>}

      {data?.labs && (
        <>
          <SimTabs tool={tool} onChange={setChosen} note={(item) => tabNote(labs.filter((lab) => lab.tool === item.id))} />
          {mine.some((lab) => !lab.is_open) && (
            <p className="student-status">🔒 A locked lab opens when your lecturer gives your class access.</p>
          )}
          {MODES.map((mode) => {
            const list = mine.filter((lab) => lab.mode === mode.id)
            if (list.length === 0) return null
            return (
              <section className="sim-mode" key={mode.id}>
                <h2>{mode.icon} {mode.name}</h2>
                <ul className="sim-labs">
                  {list.map((lab) => {
                    const done = lab.solved === lab.total
                    const late = !done && lab.due_at && new Date(lab.due_at) < new Date()
                    return (
                      <li key={lab.id} className={lab.is_open ? '' : 'locked'}>
                        <img src={pictureUrl(lab.picture)} alt="" />
                        <div>
                          <h3>{lab.title}</h3>
                          <p>{lab.tagline}</p>
                          <p className="sim-facts">{lab.solved} of {lab.total} tasks · About {lab.minutes} min · {lab.xp_reward} XP</p>
                          {lab.due_at && !done && <p className={late ? 'sim-late' : 'sim-due'}>{late ? 'Late! It was due' : 'Due'} {dueText(lab.due_at)}</p>}
                        </div>
                        {lab.is_open
                          ? <Link className={`topic-btn ${done ? 'done' : ''}`} to={`/student/simulators/${lab.id}`}>{done ? '✓ Open Again' : lab.solved > 0 ? 'Continue →' : 'Start →'}</Link>
                          : <button type="button" className="topic-btn" disabled>🔒 Locked</button>}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </>
  )
}

export function SimTabs({ tool, onChange, note }) {
  return (
    <div className="sim-tools-pick">
      {TOOLS.map((item) => (
        <button type="button" key={item.id} className={item.color} aria-pressed={item === tool} onClick={() => onChange(item.id)}>
          <img src={pictureUrl(item.picture)} alt="" />
          <strong>{item.name}</strong>
          <span>{item.use}</span>
          <small>{note(item)}</small>
        </button>
      ))}
    </div>
  )
}
