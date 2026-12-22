import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import HeroSays from './HeroSays'
import RewardNotice from './RewardNotice'
import './App.css'
import './Student.css'

async function fetchMission(missionId, studentId) {
  const { data: mission, error } = await supabase
    .from('missions')
    .select('id, title, description, topics(topic_number, title), mission_steps(id, step_number, situation, question, options)')
    .eq('id', missionId)
    .eq('is_active', true)
    .order('step_number', { referencedTable: 'mission_steps' })
    .maybeSingle()
  if (error || !mission) return { error, mission }

  const { data: answers, error: answersError } = await supabase
    .from('mission_answers')
    .select('step_id, option_id, feedback')
    .eq('student_id', studentId)
  if (answersError) return { error: answersError }
  return {
    mission,
    solved: Object.fromEntries(answers.map((row) => [row.step_id, { option: row.option_id, feedback: row.feedback }])),
  }
}

function SolvedStep({ step, answer }) {
  return (
    <article className="student-note quiz-review">
      <p className="mission-situation">{step.situation}</p>
      <h2>{step.step_number}. {step.question}</h2>
      <p><strong>✅ {step.options.find((option) => option.id === answer.option)?.text}</strong></p>
      <p className="quiz-explanation" role="status">{answer.feedback}</p>
    </article>
  )
}

function CurrentStep({ step, onSolved }) {
  const [wrong, setWrong] = useState({})
  const [latest, setLatest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function choose(option) {
    setBusy(true)
    setError('')
    const { data, error: answerError } = await supabase.rpc('answer_mission_step', {
      p_step_id: step.id,
      p_option: option,
    })
    setBusy(false)
    if (answerError) {
      setError(answerError.message)
    } else if (data.is_correct) {
      onSolved(step.id, { option, feedback: data.feedback })
    } else {
      setWrong({ ...wrong, [option]: true })
      setLatest(data.feedback)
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

function Mission({ missionId }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchMission(missionId, profile.id).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [missionId, profile.id])

  if (!data) return <p>Loading mission...</p>
  if (data.error) {
    return <div className="student-error" role="alert">Could not load this mission: {data.error.message}</div>
  }
  if (!data.mission) return <p>This mission was not found.</p>

  const { mission, solved } = data
  const steps = mission.mission_steps
  const done = steps.filter((step) => solved[step.id])
  const current = steps.find((step) => !solved[step.id])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">MISSION · TOPIC {String(mission.topics.topic_number).padStart(2, '0')}</span>
          <h1>{mission.title}</h1>
        </div>
      </header>

      <HeroSays topicNumber={mission.topics.topic_number}>{mission.description}</HeroSays>

      <section className="student-progress">
        <div className="progress-row">
          <span>Decisions made</span>
          <strong>{done.length} of {steps.length}</strong>
        </div>
        <div className="progress-track"><span style={{ width: `${steps.length ? (done.length / steps.length) * 100 : 0}%` }}></span></div>
      </section>

      {done.map((step) => <SolvedStep key={step.id} step={step} answer={solved[step.id]} />)}

      {current && (
        <CurrentStep
          key={current.id}
          step={current}
          onSolved={(stepId, answer) => setData({ mission, solved: { ...solved, [stepId]: answer } })}
        />
      )}

      {steps.length > 0 && !current && (
        <>
          <section className="quiz-score" role="status">
            <span>🚀</span>
            <div>
              <h2>Mission accomplished!</h2>
              <p>You solved every part of this mission. Well done, Cyber Hero!</p>
            </div>
          </section>
          <RewardNotice studentId={profile.id} eventKey={`mission:${profile.id}:${mission.id}`} />
          <div className="student-complete">
            <Link className="primary-btn" to="/student/missions">More Missions</Link>
            <Link className="secondary-btn" to={`/student/quiz/${mission.topics.topic_number}`}>🧠 Take the Quiz</Link>
          </div>
        </>
      )}
    </>
  )
}

export default function MissionPlay() {
  const { missionId } = useParams()
  return (
    <>
      <Link className="student-back" to="/student/missions">← Back to Cyber Missions</Link>
      {/^[0-9a-f-]{36}$/i.test(missionId)
        ? <Mission key={missionId} missionId={missionId} />
        : <p>This mission was not found.</p>}
    </>
  )
}
