import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { labError } from './lib/labErrors'
import { useMaximize } from './lib/useMaximize'
import { pictureUrl } from './noteArt'
import RewardNotice from './RewardNotice'
import { Terminal, CipherBench, Firewall, LogViewer } from './LabWorkspaces'
import './Student.css'
import './FlipNotes.css'
import './Labs.css'

const WORKSPACES = { terminal: Terminal, cipher: CipherBench, firewall: Firewall, logs: LogViewer }

async function fetchLab(labId, studentId) {
  const [lab, answers] = await Promise.all([
    supabase
      .from('cyber_labs')
      .select('*, cyber_lab_tasks(task_number, title, instruction, hint, check_keys)')
      .eq('id', labId)
      .order('task_number', { referencedTable: 'cyber_lab_tasks' })
      .maybeSingle(),
    supabase.from('cyber_lab_answers').select('task_number, given, feedback').eq('student_id', studentId).eq('lab_id', labId),
  ])
  const error = lab.error || answers.error
  if (error) return { error }
  return { lab: lab.data, solved: Object.fromEntries(answers.data.map((row) => [row.task_number, row])) }
}

function CurrentTask({ labId, task, workState, onSolved }) {
  const [text, setText] = useState('')
  const [wrongTry, setWrongTry] = useState(null) // the text or work that was wrong
  const [hint, setHint] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const typed = !task.check_keys
  const attempt = typed ? text : workState
  const wrong = wrongTry === attempt

  async function check(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setWrongTry(null)
    const answer = typed
      ? { text }
      : { state: Object.fromEntries(task.check_keys.map((key) => [key, workState[key] ?? null])) }
    const { data, error: checkError } = await supabase.rpc('answer_cyber_lab', {
      p_lab: labId, p_task: task.task_number, p_answer: answer,
    })
    setBusy(false)
    if (checkError) setError(labError(checkError))
    else if (data.is_correct) onSolved({ task_number: task.task_number, given: typed ? text.trim() : null, feedback: data.feedback })
    else setWrongTry(attempt)
  }

  return (
    <form className="lab-task current" onSubmit={check}>
      <h2><span>{task.task_number}</span>{task.title}</h2>
      <p>{task.instruction}</p>
      {typed && (
        <input
          className="lab-answer"
          aria-label="Your answer"
          placeholder="Type your answer"
          value={text}
          maxLength="100"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck="false"
          onChange={(event) => { setText(event.target.value) }}
        />
      )}
      <div className="lab-buttons">
        <button className="primary-btn" disabled={busy || (typed && !text.trim())}>
          {busy ? 'Checking...' : typed ? 'Submit' : 'Check My Work'}
        </button>
        {!hint && <button type="button" className="secondary-btn" onClick={() => setHint(true)}>💡 Hint</button>}
      </div>
      {hint && <p className="lab-hint"><strong>💡 Hint</strong> {task.hint}</p>}
      {wrong && <p className="lab-wrong" role="alert">{typed ? 'Not quite. Look again and try another answer.' : 'Not yet. Your work does not match the task. Check it and try again.'}</p>}
      {error && <div className="student-error" role="alert">{error}</div>}
    </form>
  )
}

function Lab({ labId }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [workState, setWorkState] = useState({})
  const [round, setRound] = useState(0)
  const [maximized, setMaximized] = useMaximize()

  useEffect(() => {
    let mounted = true
    fetchLab(labId, profile.id).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [labId, profile.id])

  if (!data) return <p>Loading lab...</p>
  if (data.error) return <div className="student-error" role="alert">{labError(data.error)}</div>
  if (!data.lab) return <p>This lab was not found.</p>

  const { lab, solved } = data
  const tasks = lab.cyber_lab_tasks
  const current = tasks.find((task) => !solved[task.task_number])
  const doneCount = tasks.filter((task) => solved[task.task_number]).length
  const Workspace = WORKSPACES[lab.world.workspace]

  function reset() {
    if (!window.confirm('Start with a fresh workspace? Your solved tasks are kept.')) return
    setWorkState({})
    setRound(round + 1)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">LAB {lab.lab_number} · TOPIC {lab.topic_number} · {lab.level.toUpperCase()}</span>
          <h1>{lab.title}</h1>
        </div>
      </header>

      <div className={`lab ${maximized ? 'maximized' : ''}`}>
        <section className="lab-guide" aria-label="Tasks">
          <div className="lab-story">
            <img src={pictureUrl(lab.picture)} alt="" />
            <p>{lab.story}</p>
          </div>
          <div className="progress-row"><span>Tasks solved</span><strong>{doneCount} of {tasks.length}</strong></div>
          <div className="progress-track"><span style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%` }}></span></div>

          {!current && tasks.length > 0 && (
            <div className="lab-finished" role="status">
              <h2>🏆 Lab completed!</h2>
              <p>Great work, Cyber Hero! You can keep practising in the workspace.</p>
              <RewardNotice studentId={profile.id} eventKey={`lab:${lab.id}:${profile.id}`} />
              <Link className="primary-btn" to="/student/labs">More Labs</Link>
            </div>
          )}

          {current && (
            <CurrentTask
              key={current.task_number}
              labId={lab.id}
              task={current}
              workState={workState}
              onSolved={(row) => setData({ lab, solved: { ...solved, [row.task_number]: row } })}
            />
          )}

          <ol className="lab-list">
            {tasks.filter((task) => task !== current).map((task) => {
              const answer = solved[task.task_number]
              return (
                <li key={task.task_number} className={`lab-task ${answer ? 'solved' : 'later'}`}>
                  <h2><span>{answer ? '✓' : task.task_number}</span>{task.title}</h2>
                  {answer && <p>{answer.given && <strong>{answer.given}. </strong>}{answer.feedback}</p>}
                </li>
              )
            })}
          </ol>
        </section>

        <section className="lab-work" aria-label="Workspace">
          <div className="lab-bar">
            <i></i><i></i><i></i>
            <button type="button" className="note-maximize" onClick={reset}>Reset</button>
            <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>{maximized ? 'Minimize' : 'Maximize'}</button>
          </div>
          {Workspace
            ? <Workspace key={round} world={lab.world} onState={setWorkState} />
            : <p>This lab needs a newer version of the website.</p>}
        </section>
      </div>
    </>
  )
}

export default function LabPlay() {
  const { labId } = useParams()
  return (
    <>
      <Link className="student-back" to="/student/labs">← Back to Cyber Labs</Link>
      <Lab key={labId} labId={labId} />
    </>
  )
}
