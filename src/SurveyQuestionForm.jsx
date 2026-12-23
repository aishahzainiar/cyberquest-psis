import { useState } from 'react'
import { KINDS, LIKERT, TIMES } from './lib/survey'

// A new question, or a change of one. onSave(values) returns an error text, or nothing.
export default function SurveyQuestionForm({ question, lastSection = '', onSave, onCancel }) {
  const [form, setForm] = useState(() => ({
    kind: question?.kind ?? 'likert',
    phase: question?.phase ?? 'both',
    section: question?.section ?? lastSection,
    question: question?.question ?? '',
    options: question?.options.join('\n') ?? '',
    correct: String(question?.correct ?? ''),
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const locked = question?.answered
  const options = form.options.split('\n').map((line) => line.trim()).filter(Boolean)
  const set = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const problem = await onSave({ ...form, options, correct: Number(form.correct) <= options.length ? form.correct : '' })
    setBusy(false)
    setError(problem ?? '')
  }

  return (
    <form className="class-form survey-edit" onSubmit={save}>
      <h2>{question ? 'Edit Question' : 'New Question'}</h2>
      {locked && <p className="class-hint">Students have answered this question. You can correct its words, but do not change its meaning.</p>}
      <div className="survey-row">
        <label>Type
          <select name="kind" value={form.kind} disabled={locked} onChange={set}>{Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        </label>
        <label>Shown in
          <select name="phase" value={form.phase} disabled={locked} onChange={set}>{Object.entries(TIMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        </label>
      </div>
      <label>Section (optional)
        <input name="section" value={form.section} maxLength={150} placeholder="e.g. Part A: Confidence" onChange={set} />
      </label>
      <label>Question
        <textarea name="question" rows={3} value={form.question} maxLength={1000} required placeholder={form.kind === 'likert' ? 'e.g. I can recognise a phishing email.' : ''} onChange={set} />
      </label>
      {form.kind === 'likert' && <p className="class-hint">Students choose: {LIKERT.map((text, i) => <span key={text}>{i > 0 && ' · '}{i + 1} = <span>{text}</span></span>)}</p>}
      {form.kind === 'choice' && (
        <>
          <label>Choices, one on each line
            <textarea name="options" rows={5} value={form.options} required onChange={set} />
          </label>
          <label>Right answer
            <select name="correct" value={form.correct} onChange={set}>
              <option value="">There is no right answer</option>
              {options.map((text, i) => <option key={i} value={i + 1} translate="no">{i + 1}. {text}</option>)}
            </select>
          </label>
          <p className="class-hint">Choose the right answer for a knowledge question. The results then show how many students were right. Students never see it.</p>
        </>
      )}
      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-actions">
        <button className="class-btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save Question'}</button>
        <button type="button" className="class-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
