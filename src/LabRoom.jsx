import { useState } from 'react'
import { useMaximize } from './lib/useMaximize'
import { playSound } from './lib/sound'
import { pictureUrl } from './noteArt'
import './Student.css'
import './FlipNotes.css'
import './Labs.css'
import { ask } from './lang'

function CurrentTask({ task, workState, onCheck, onSolved, onError }) {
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
    const { data, error: checkError } = await onCheck(task.task_number, answer)
    setBusy(false)
    if (checkError) setError(onError(checkError))
    else if (data.is_correct) onSolved({ task_number: task.task_number, given: typed ? text.trim() : null, feedback: data.feedback })
    else {
      playSound('wrong')
      setWrongTry(attempt)
    }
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

// Tasks on the left and a workspace on the right, for Cyber Labs and the Tool Simulator.
// lab: { title, story, picture, world }. solved: { task_number: { given, feedback } }.
// onCheck(task_number, answer) asks the database. children are shown when every task is solved.
// answers: the answer key of a lecturer. All tasks are then open and nothing is checked.
export default function LabRoom({ eyebrow, lab, tasks, solved, Workspace, onCheck, onSolved, onError, answers, children }) {
  const [workState, setWorkState] = useState({})
  const [round, setRound] = useState(0)
  const [maximized, setMaximized] = useMaximize()
  const current = answers ? null : tasks.find((task) => !solved[task.task_number])
  const doneCount = tasks.filter((task) => solved[task.task_number]).length

  function solve(row) {
    playSound(doneCount + 1 === tasks.length ? 'win' : 'right')
    onSolved(row)
  }

  function reset() {
    if (!ask(answers ? 'Start with a fresh workspace?' : 'Start with a fresh workspace? Your solved tasks are kept.')) return
    setWorkState({})
    setRound(round + 1)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{eyebrow}</span>
          <h1>{lab.title}</h1>
        </div>
      </header>

      <div className={`lab ${maximized ? 'maximized' : ''}`}>
        <section className="lab-guide" aria-label="Tasks">
          <div className="lab-story">
            <img src={pictureUrl(lab.picture)} alt="" />
            <p>{lab.story}</p>
          </div>
          {!answers && (
            <>
              <div className="progress-row"><span>Tasks solved</span><strong>{doneCount} of {tasks.length}</strong></div>
              <div className="progress-track"><span style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%` }}></span></div>
            </>
          )}

          {!answers && !current && tasks.length > 0 && <div className="lab-finished" role="status">{children}</div>}

          {current && (
            <CurrentTask key={current.task_number} task={current} workState={workState} onCheck={onCheck} onSolved={solve} onError={onError} />
          )}

          <ol className="lab-list">
            {answers && tasks.map((task) => {
              const key = answers.find((row) => row.task_number === task.task_number)
              return (
                <li key={task.task_number} className="lab-task">
                  <h2><span>{task.task_number}</span>{task.title}</h2>
                  <p>{task.instruction}</p>
                  <details className="lab-key">
                    <summary>Show answer</summary>
                    <p><strong translate={key?.answer.text ? 'no' : undefined}>{key?.answer.text ? key.answer.text[0] : Object.entries(key?.answer.state ?? {}).map(([name, value]) => `${name === 'shown' ? 'Displayed packets' : name} = ${value.replaceAll(',', ', ')}`).join(' · ')}</strong></p>
                    <p>{key?.why}</p>
                    <p>💡 {task.hint}</p>
                  </details>
                </li>
              )
            })}
            {!answers && tasks.filter((task) => task !== current).map((task) => {
              const answer = solved[task.task_number]
              return (
                <li key={task.task_number} className={`lab-task ${answer ? 'solved' : 'later'}`}>
                  <h2><span>{answer ? '✓' : task.task_number}</span>{task.title}</h2>
                  {answer && <p>{answer.given && <strong translate="no">{answer.given}. </strong>}{answer.feedback}</p>}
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
