import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { boxTime, fetchMyClasses } from './lib/classes'
import { dueText } from './classThemes'
import { pictureUrl } from './noteArt'
import { MODES, simError, TOOLS } from './simTools'
import { SimTabs } from './SimHub'
import './ManageClasses.css'
import './Labs.css'
import './Sims.css'

async function fetchStart(profile) {
  const [mine, labs] = await Promise.all([
    fetchMyClasses(profile),
    supabase.from('sim_labs').select('id, tool, mode, lab_number, title, tagline, picture, minutes, sim_tasks(task_number)').order('lab_number'),
  ])
  const error = mine.error || labs.error
  return error ? { error } : { classes: mine.classes, labs: labs.data }
}

export default function SimManager() {
  const { profile } = useOutletContext()
  const [start, setStart] = useState(null)
  const [classId, setClassId] = useState('')
  const [toolId, setToolId] = useState(TOOLS[0].id)
  const [work, setWork] = useState(null) // { classId, toolId, access: { labId: due }, students }
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tool = TOOLS.find((item) => item.id === toolId)

  useEffect(() => {
    let mounted = true
    fetchStart(profile).then((result) => {
      if (!mounted) return
      setStart(result)
      setClassId(result.classes?.[0]?.id ?? '')
    })
    return () => { mounted = false }
  }, [profile])

  const loadWork = useCallback(async () => {
    const [access, progress] = await Promise.all([
      supabase.from('sim_access').select('lab_id, due_at').eq('class_id', classId),
      supabase.rpc('sim_class_progress', { p_class: classId, p_tool: toolId }),
    ])
    const loadError = access.error || progress.error
    if (loadError) return { loadError }
    return { classId, toolId, access: Object.fromEntries(access.data.map((row) => [row.lab_id, row.due_at])), students: progress.data }
  }, [classId, toolId])

  useEffect(() => {
    if (!classId) return
    let mounted = true
    loadWork().then((result) => {
      if (!mounted) return
      if (result.loadError) setError(simError(result.loadError))
      else setWork(result)
    })
    return () => { mounted = false }
  }, [classId, loadWork])

  async function setAccess(labs, open) {
    setBusy(true)
    setError('')
    const { error: saveError } = await supabase.rpc('set_sim_access', {
      p_class: classId, p_labs: labs.map((lab) => lab.id), p_open: open, p_due: open && due ? new Date(due).toISOString() : null,
    })
    const result = saveError ? null : await loadWork()
    setBusy(false)
    if (saveError) setError(simError(saveError))
    else if (result.loadError) setError(simError(result.loadError))
    else setWork(result)
  }

  const labs = start?.labs ?? []
  const current = work?.classId === classId ? work : null
  const isOpen = (lab) => Boolean(current) && lab.id in current.access
  const mine = labs.filter((lab) => lab.tool === toolId)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Tool Simulator 🖥️</h1>
          <p>Every lab is closed until you open it for a class. Open the labs that you want to give as a task.</p>
        </div>
      </header>

      {!start && <p>Loading the simulator...</p>}
      {start?.error && <div className="class-message error" role="alert">{simError(start.error)}</div>}
      {start?.classes?.length === 0 && <p className="class-empty">You have no classes yet. Ask your administrator to assign your classes.</p>}
      {start?.classes && labs.length === 0 && <p className="class-empty">There are no simulator labs yet. Run the simulator content SQL files first.</p>}

      {start?.classes?.length > 0 && labs.length > 0 && (
        <>
          <div className="sim-settings">
            <label>Class
              <select value={classId} onChange={(event) => setClassId(event.target.value)}>
                {start.classes.map((item) => <option key={item.id} value={item.id}>{item.class_name}</option>)}
              </select>
            </label>
            <label>Due date for the labs you open next (optional)
              <input type="datetime-local" min={boxTime(new Date())} value={due} onChange={(event) => setDue(event.target.value)} />
            </label>
          </div>

          <SimTabs tool={tool} onChange={setToolId} note={(item) => {
            const list = labs.filter((lab) => lab.tool === item.id)
            return `${list.filter(isOpen).length} of ${list.length} labs open`
          }} />
          {error && <div className="class-message error" role="alert">{error}</div>}

          {MODES.map((mode) => {
            const list = mine.filter((lab) => lab.mode === mode.id)
            if (list.length === 0) return null
            const allOpen = list.every(isOpen)
            return (
              <section className="sim-mode" key={mode.id}>
                <h2>{mode.icon} {mode.name} <small>{list.length} labs, {list.reduce((sum, lab) => sum + lab.sim_tasks.length, 0)} activities</small>
                  <span>
                    <button type="button" className="class-btn primary" disabled={busy || !current || (allOpen && !due)} onClick={() => setAccess(due ? list : list.filter((lab) => !isOpen(lab)), true)}>{allOpen && due ? 'Set Due Date for All' : 'Open All'}</button>
                    <button type="button" className="class-btn" disabled={busy || !list.some(isOpen)} onClick={() => setAccess(list, false)}>Close All</button>
                  </span>
                </h2>
                <ul className="sim-labs">
                  {list.map((lab) => {
                    const open = isOpen(lab)
                    const dueAt = current?.access[lab.id]
                    return (
                      <li key={lab.id} className={open ? 'open' : ''}>
                        <img src={pictureUrl(lab.picture)} alt="" />
                        <div>
                          <h3>{lab.title}</h3>
                          <p>{lab.tagline}</p>
                          <p className="sim-facts">{lab.sim_tasks.length} tasks · About {lab.minutes} min{open && dueAt && ` · Due ${dueText(dueAt)}`}</p>
                        </div>
                        <div className="sim-actions">
                          <button type="button" role="switch" className="sim-switch" aria-checked={open} aria-label={`Open ${lab.title} for this class`} disabled={busy || !current} onClick={() => setAccess([lab], !open)}><i></i>{open ? 'Open' : 'Closed'}</button>
                          <Link className="class-btn" to={`/${profile.role}/simulators/${lab.id}`}>Preview</Link>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}

          <h2 className="admin-section-title">{tool.name} Progress</h2>
          {!current && !error && <p>Loading progress...</p>}
          {current?.toolId === toolId && <Progress labs={mine.filter((lab) => isOpen(lab) || current.students.some((student) => student.labs[lab.id]))} work={current} />}
        </>
      )}
    </>
  )
}

function Progress({ labs, work }) {
  if (work.students.length === 0) return <p className="class-empty">There are no students in this class yet.</p>
  if (labs.length === 0) return <p className="class-empty">Open a lab to see the progress of your students here.</p>
  const ordered = MODES.flatMap((mode) => labs.filter((lab) => lab.mode === mode.id).map((lab) => ({ ...lab, icon: mode.icon })))
  return (
    <div className="sim-progress" tabIndex="0" role="region" aria-label="Progress of the students">
      <table className="class-table">
        <thead><tr><th>Student</th>{ordered.map((lab) => <th key={lab.id} title={lab.title}>{lab.icon} Lab {lab.lab_number}</th>)}<th>Done</th></tr></thead>
        <tbody>
          {work.students.map((student) => (
            <tr key={student.id}>
              <td><strong>{student.name}</strong><small>{student.number}</small></td>
              {ordered.map((lab) => {
                const row = student.labs[lab.id]
                const due = work.access[lab.id]
                const late = due && new Date(row?.completed_at ?? Date.now()) > new Date(due)
                return <td key={lab.id} className={row?.completed_at ? 'done' : ''}>{row?.completed_at ? '✅' : `${row?.solved ?? 0}/${lab.sim_tasks.length}`}{late && <em>Late</em>}</td>
              })}
              <td>{ordered.filter((lab) => student.labs[lab.id]?.completed_at).length}/{ordered.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
