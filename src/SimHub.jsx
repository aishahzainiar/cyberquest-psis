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

// The database gives a student only the labs that are open for their class.
async function fetchLabs(studentId) {
  const [labs, open, answers] = await Promise.all([
    supabase
      .from('sim_labs')
      .select('id, tool, mode, lab_number, title, tagline, picture, minutes, xp_reward, sim_tasks(task_number)')
      .order('lab_number'),
    supabase.rpc('my_open_sims'),
    supabase.from('sim_answers').select('lab_id').eq('student_id', studentId),
  ])
  const error = labs.error || open.error || answers.error
  if (error) return { error }
  return {
    labs: labs.data.map(({ sim_tasks: tasks, ...lab }) => ({
      ...lab,
      total: tasks.length,
      solved: answers.data.filter((row) => row.lab_id === lab.id).length,
      due: open.data.find((row) => row.lab_id === lab.id)?.due_at,
    })),
  }
}

export default function SimHub() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [chosen, setChosen] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchLabs(profile.id).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [profile.id])

  const labs = data?.labs ?? []
  const tool = TOOLS.find((item) => item.id === chosen) ?? TOOLS.find((item) => labs.some((lab) => lab.tool === item.id)) ?? TOOLS[0]
  const mine = labs.filter((lab) => lab.tool === tool.id)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Tool Simulator 🖥️</h1>
          <p>Practise with Wireshark, Nmap, FTK Imager and Autopsy, with pretend data. Nothing to install.</p>
        </div>
      </header>

      {!data && <p>Loading the simulator...</p>}
      {data?.error && <div className="student-error" role="alert">{simError(data.error)}</div>}

      {data?.labs && (
        <>
          <SimTabs tool={tool} onChange={setChosen} note={(item) => {
            const list = labs.filter((lab) => lab.tool === item.id)
            return list.length ? `${list.filter((lab) => lab.solved === lab.total).length} of ${list.length} labs done` : '🔒 Not open yet'
          }} />
          {mine.length === 0 && (
            <div className="sim-locked">
              <img src={pictureUrl('🔒')} alt="" />
              <h2>{tool.name} is not open yet</h2>
              <p>Your lecturer opens the labs for your class. Come back when your lecturer gives you a task.</p>
            </div>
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
                    const late = !done && lab.due && new Date(lab.due) < new Date()
                    return (
                      <li key={lab.id}>
                        <img src={pictureUrl(lab.picture)} alt="" />
                        <div>
                          <h3>{lab.title}</h3>
                          <p>{lab.tagline}</p>
                          <p className="sim-facts">{lab.solved} of {lab.total} tasks · About {lab.minutes} min · {lab.xp_reward} XP</p>
                          {lab.due && !done && <p className={late ? 'sim-late' : 'sim-due'}>{late ? 'Late! It was due' : 'Due'} {dueText(lab.due)}</p>}
                        </div>
                        <Link className={`topic-btn ${done ? 'done' : ''}`} to={`/student/simulators/${lab.id}`}>{done ? '✓ Open Again' : lab.solved > 0 ? 'Continue →' : 'Start →'}</Link>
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
