import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { playSound } from './lib/sound'
import { PHASES, surveyError } from './lib/survey'
import HomeLink from './HomeLink'
import SurveyConsent from './SurveyConsent'
import SurveyForm from './SurveyForm'
import { NextStep, StepGate } from './TopicSteps'
import './App.css'
import './Student.css'

// A closed survey, or somebody who is not a student.
function NoSurvey({ role, topicNumber, phase }) {
  return (
    <section className="student-note">
      <h1 className="survey-title">📋 {PHASES[phase]}</h1>
      <p>{role === 'student' ? 'This survey is not open yet.' : 'Only students answer this survey, after an admin opens it.'}</p>
      {role === 'admin' && <Link className="primary-btn" to={`/admin/surveys?chapter=${topicNumber}`}>Write the Questions →</Link>}
    </section>
  )
}

function Survey({ topicNumber, phase }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [started, setStarted] = useState(false) // the instructions come first
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase.rpc('get_survey', { p_topic_number: Number(topicNumber), p_phase: phase }).then(({ data: survey, error: loadError }) => {
      if (!mounted) return
      if (loadError) setError(surveyError(loadError))
      else setData(survey ?? { closed: true })
    })
    return () => { mounted = false }
  }, [topicNumber, phase])

  if (error) return <div className="student-error" role="alert">{error}</div>
  if (!data) return <p>Loading the survey...</p>
  if (data.closed || !data.questions) return <NoSurvey role={profile.role} topicNumber={topicNumber} phase={phase} />

  async function submit(answers) {
    const { error: sendError } = await supabase.rpc('submit_survey', { p_topic_number: Number(topicNumber), p_phase: phase, p_answers: answers })
    if (sendError) return surveyError(sendError)
    playSound('right')
    setData({ ...data, done: true })
    window.scrollTo(0, 0)
    return ''
  }

  function choose(agreed) {
    setData({ ...data, agreed })
    setStarted(true)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">CHAPTER {topicNumber} · RESEARCH</span>
          <h1>{PHASES[phase]}</h1>
          <p>{data.topic}</p>
        </div>
      </header>

      {!started && !data.done && <SurveyConsent title={data.title} consent={data.consent} agreed={data.agreed} onChoice={choose} />}
      {started && !data.done && (
        <section className="student-note">
          <p>{phase === 'pre' ? 'Answer before you start this chapter. There are no marks, so be honest!' : 'You finished this chapter! Tell us how it is now. There are no marks, so be honest!'}</p>
          {!data.agreed && <p className="class-hint">You do not take part in the research, so your answers are not saved. We only note that you are done.</p>}
          <SurveyForm questions={data.questions} draftKey={`cyberquest-survey-${profile.id}-${topicNumber}-${phase}`} onSubmit={submit} />
        </section>
      )}
      {data.done && (
        <>
          <section className="quiz-score" role="status">
            <span>{data.agreed ? '💜' : '👍'}</span>
            <div>
              <h2>{data.agreed ? 'Thank you! Your answers were sent.' : 'Thank you! This survey is done.'}</h2>
              <p>{data.agreed ? 'You help us to make learning better.' : 'Your answers were not saved. You can change your mind in My Profile.'}</p>
            </div>
          </section>
          <NextStep topicNumber={topicNumber} />
        </>
      )}
    </>
  )
}

export default function SurveyPage() {
  const { topicNumber, phase } = useParams()
  return (
    <>
      <HomeLink className="student-back" before="← Back to" />
      {/^\d{1,4}$/.test(topicNumber) && PHASES[phase]
        ? <StepGate topicNumber={topicNumber} kind="survey" id={phase}><Survey topicNumber={topicNumber} phase={phase} /></StepGate>
        : <p>This survey was not found.</p>}
    </>
  )
}
