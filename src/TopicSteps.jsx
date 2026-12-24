import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import HomeLink from './HomeLink'
import NoClass from './NoClass'
import { fetchJourney } from './lib/journey'
import { SCENES } from './scenes/list'
import { chapterOf } from './syllabus'
import './Survey.css'
import './TopicSteps.css'

// The steps of one topic. Finished steps can be opened again, later steps are locked.
export function TopicSteps({ topic }) {
  return (
    <ol className="topic-steps">
      {topic.steps.map((step) => {
        const state = step.optional ? 'soon' : !step.open ? 'locked' : step.done ? 'done' : 'now'
        const content = (
          <>
            <span className="step-icon" aria-hidden="true">{state === 'locked' ? '🔒' : step.icon}</span>
            <span className="step-text"><strong>{step.name}</strong><small>{step.detail}</small></span>
            <span className="step-state">
              {state === 'soon' ? '' : state === 'locked' ? 'Locked' : step.done ? '✓ Done' : step === topic.next ? 'Next' : 'Open'}
            </span>
          </>
        )
        return (
          <li key={step.path} className={state}>
            {state === 'locked' ? <div>{content}</div> : <Link to={step.path}>{content}</Link>}
          </li>
        )
      })}
      {/* Extra practice: always open, and not a step to finish. */}
      <li>
        <Link to={`/student/scenes?chapter=${topic.topic_number}`}>
          <span className="step-icon" aria-hidden="true">🎬</span>
          <span className="step-text"><strong>3D Simulations</strong><small>{SCENES.filter(({ subtopic }) => chapterOf(subtopic) === topic.topic_number).length} simulations</small></span>
        </Link>
      </li>
    </ol>
  )
}

function useTopicJourney(topicNumber) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchJourney(profile).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [profile])

  return {
    loading: !data,
    error: data?.error,
    noClass: data?.noClass,
    topic: data?.topics?.find((item) => item.topic_number === Number(topicNumber)),
  }
}

// Shown after a finished step: the way to the next one.
export function NextStep({ topicNumber, children }) {
  const { topic } = useTopicJourney(topicNumber)
  return (
    <div className="next-step">
      {topic && <TopicSteps topic={topic} />}
      <div className="student-complete">
        {topic?.next && <Link className="primary-btn" to={topic.next.path}>{topic.next.icon} {topic.next.action}</Link>}
        {children}
        <HomeLink className="secondary-btn" before="🏠" />
      </div>
    </div>
  )
}

// After the quiz: the survey that comes next, if there is one.
export function NextSurvey({ topicNumber }) {
  const next = useTopicJourney(topicNumber).topic?.next
  if (next?.kind !== 'survey') return null
  return <div className="survey-banner"><p>📋 One last thing: a short survey about this chapter.</p><Link className="primary-btn" to={next.path}>{next.action}</Link></div>
}

// Shows its children only when the student has reached this step.
export function StepGate({ topicNumber, kind, id, children }) {
  const { loading, error, noClass, topic } = useTopicJourney(topicNumber)
  if (loading) return <p>Loading...</p>
  if (error) return <div className="student-error" role="alert">Could not load your progress: {error.message}</div>

  if (noClass) return <NoClass />

  const step = topic?.steps.find((item) => item.kind === kind && (!id || item.id === id))
  if (!step || step.open) return children
  return (
    <section className="student-note step-gate">
      <h1>🔒 {step.name} is locked</h1>
      {topic.next.kind === 'survey'
        ? <p>Please answer the short survey first. It takes only a few minutes.</p>
        : <p>Finish the steps of <strong>{topic.title}</strong> in order: all the subtopics first, then the Case Study, the quiz, and the Post-Survey last.</p>}
      <TopicSteps topic={topic} />
      <Link className="primary-btn" to={topic.next.path}>{topic.next.icon} {topic.next.action}</Link>
    </section>
  )
}
