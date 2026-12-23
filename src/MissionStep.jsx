import { useState } from 'react'
import { playSound } from './lib/sound'
import './App.css'
import './Student.css'

// The decision that a student makes now. onAnswer(option) returns { data, error }.
export default function MissionStep({ step, onAnswer, onSolved }) {
  const [wrong, setWrong] = useState({})
  const [latest, setLatest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function choose(option) {
    setBusy(true)
    setError('')
    const { data, error: answerError } = await onAnswer(option)
    setBusy(false)
    if (answerError) {
      setError(answerError.message)
    } else if (data.is_correct) {
      onSolved(step.id, { option, feedback: data.feedback })
    } else {
      setWrong({ ...wrong, [option]: true })
      setLatest(data.feedback)
      playSound('wrong')
    }
  }

  return (
    <section className="student-note">
      <p className="mission-situation">{step.situation}</p>
      <h2>{step.step_number}. {step.question}</h2>
      <div className="mission-options">
        {step.options.map((option) => (
          <button key={option.id} disabled={busy || wrong[option.id]} onClick={() => choose(option.id)}>
            {wrong[option.id] ? '❌ ' : ''}{option.text}
          </button>
        ))}
      </div>
      {latest && <p className="mission-hint" role="status"><strong>Not quite.</strong> {latest} Try another choice.</p>}
      {error && <div className="student-error" role="alert">{error}</div>}
    </section>
  )
}
