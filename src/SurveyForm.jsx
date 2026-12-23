import { useRef, useState } from 'react'
import { LIKERT } from './lib/survey'
import './Survey.css'

// The questions of a survey. The texts of the study are shown as they were written, so they are not translated.
// draftKey: keeps the answers during a refresh. onSubmit(answers) returns an error text, or nothing.
export default function SurveyForm({ questions, draftKey, onSubmit }) {
  const [answers, setAnswers] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey)) ?? {} } catch { return {} }
  })
  const [missing, setMissing] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const form = useRef(null)
  const needed = questions.filter(({ kind }) => kind !== 'text')
  const open = needed.filter(({ id }) => !answers[id]).map(({ id }) => id)

  function answer(id, value) {
    const next = { ...answers, [id]: value }
    setAnswers(next)
    setMissing(missing.filter((item) => item !== id))
    setError('')
    if (draftKey) try { sessionStorage.setItem(draftKey, JSON.stringify(next)) } catch { /* lost after a refresh */ }
  }

  async function submit(event) {
    event.preventDefault()
    setMissing(open)
    if (open.length > 0) {
      setError(`${open.length} question${open.length === 1 ? '' : 's'} still need${open.length === 1 ? 's' : ''} an answer.`)
      form.current.querySelector(`[name="${open[0]}"]`)?.focus()
      return
    }
    setBusy(true)
    const problem = await onSubmit(answers)
    setBusy(false)
    if (problem) setError(problem)
    else if (draftKey) sessionStorage.removeItem(draftKey)
  }

  return (
    <form className="survey" onSubmit={submit} ref={form} noValidate>
      <div className="progress-row"><span>Questions answered</span><strong>{needed.length - open.length} of {needed.length}</strong></div>
      <div className="progress-track"><span style={{ width: `${needed.length ? ((needed.length - open.length) / needed.length) * 100 : 100}%` }}></span></div>

      {questions.map(({ id, kind, section, question, options }, i) => (
        <div key={id}>
          {section && section !== questions[i - 1]?.section && <h2 className="survey-section" translate="no">{section}</h2>}
          <fieldset className={`survey-question ${missing.includes(id) ? 'missing' : ''}`}>
            <legend translate="no">{i + 1}. {question}</legend>
            {kind === 'text' ? (
              <textarea name={id} rows={3} maxLength={2000} aria-label="Your answer" placeholder="Your answer (you may leave this empty)" value={answers[id] ?? ''} onChange={(event) => answer(id, event.target.value)} />
            ) : (
              <div className={kind === 'likert' ? 'survey-scale' : 'survey-choices'}>
                {(kind === 'likert' ? LIKERT : options).map((text, k) => (
                  <label key={k}>
                    <input type="radio" name={id} checked={answers[id] === k + 1} onChange={() => answer(id, k + 1)} />
                    {kind === 'likert' ? <><b>{k + 1}</b><span>{text}</span></> : <span translate="no">{text}</span>}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        </div>
      ))}

      {error && <div className="student-error" role="alert">{error}</div>}
      <button className="primary-btn" disabled={busy}>{busy ? 'Sending...' : 'Send My Answers'}</button>
    </form>
  )
}
