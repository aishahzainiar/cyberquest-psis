import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { playSound } from './lib/sound'
import AttemptStart from './AttemptStart'
import HeroSays from './HeroSays'
import HomeLink from './HomeLink'
import MissionStep from './MissionStep'
import RewardNotice from './RewardNotice'
import { NextStep, StepGate } from './TopicSteps'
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

  if (!data) return <p>Loading the case study...</p>
  if (data.error) {
    return <div className="student-error" role="alert">Could not load this case study: {data.error.message}</div>
  }
  if (!data.mission) return <p>This case study was not found.</p>

  const { mission, solved } = data
  const steps = mission.mission_steps
  const done = steps.filter((step) => solved[step.id])
  const current = steps.find((step) => !solved[step.id])

  return (
    <StepGate topicNumber={mission.topics.topic_number} kind="mission" id={mission.id}>
      <AttemptStart kind="missions" item={mission.id} />
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">CHAPTER {mission.topics.topic_number} · CASE STUDY</span>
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
        <MissionStep
          key={current.id}
          step={current}
          onAnswer={(option) => supabase.rpc('answer_mission_step', { p_step_id: current.id, p_option: option })}
          onSolved={(stepId, answer) => {
            playSound(done.length + 1 === steps.length ? 'win' : 'right')
            setData({ mission, solved: { ...solved, [stepId]: answer } })
          }}
        />
      )}

      {steps.length > 0 && !current && (
        <>
          <section className="quiz-score" role="status">
            <span>📂</span>
            <div>
              <h2>Case solved!</h2>
              <p>You solved every part of this case study. Well done, Cyber Hero!</p>
            </div>
          </section>
          <RewardNotice studentId={profile.id} eventKey={`mission:${profile.id}:${mission.id}`} />
          <NextStep topicNumber={mission.topics.topic_number} />
        </>
      )}
    </StepGate>
  )
}

// id is given when the page is the mission of a chapter.
export default function MissionPlay({ id }) {
  const params = useParams()
  const missionId = id ?? params.missionId
  return (
    <>
      <HomeLink className="student-back" before="← Back to" />
      {/^[0-9a-f-]{36}$/i.test(missionId)
        ? <Mission key={missionId} missionId={missionId} />
        : <p>This case study was not found.</p>}
    </>
  )
}
