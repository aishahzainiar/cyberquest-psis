import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { fetchJourney } from './lib/journey'
import { fetchRewards } from './lib/rewards'
import XpProgress from './XpProgress'
import TopicArt from './TopicArt'
import HomeworkList from './HomeworkList'
import JoinClass from './JoinClass'
import { TopicSteps } from './TopicSteps'
import './App.css'
import './Student.css'

async function fetchDashboard(profile) {
  const [journey, enrolments] = await Promise.all([
    fetchJourney(profile),
    supabase.from('student_enrolments').select('classes(class_name)').eq('student_id', profile.id),
  ])
  const error = journey.error || enrolments.error
  if (error) return { error }
  return {
    topics: journey.topics,
    classNames: enrolments.data.map((row) => row.classes?.class_name).filter(Boolean).sort().join(', '),
  }
}

export default function StudentDashboard() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [rewards, setRewards] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchDashboard(profile).then((result) => {
      if (mounted) setData(result)
    })
    fetchRewards(profile.id).then((result) => {
      if (mounted) setRewards(result)
    })
    return () => { mounted = false }
  }, [profile])

  const reload = async () => setData(await fetchDashboard(profile))

  const isStudent = profile.role === 'student'
  const topics = data?.topics ?? []
  const steps = topics.flatMap((topic) => topic.steps).filter((step) => !step.optional)
  const doneCount = steps.filter((step) => step.done).length
  const percent = steps.length ? Math.round((doneCount / steps.length) * 100) : 0

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>{isStudent ? `Hi, ${profile.username || profile.full_name}! 👋` : 'Learning Path 📚'}</h1>
          <p>
            {profile.user_id_number}
            {data?.topics && isStudent && ` · ${data.classNames || 'You are not in a class yet.'}`}
          </p>
        </div>
      </header>

      {!data && <p>Loading your dashboard...</p>}
      {data?.error && (
        <div className="student-error" role="alert">Could not load your dashboard: {data.error.message}</div>
      )}

      {data?.topics && (
        <>
          {isStudent && <JoinClass open={!data.classNames} onJoined={reload} />}
          {rewards?.error && (
            <div className="student-error" role="alert">Could not load your XP: {rewards.error.message}</div>
          )}
          {rewards?.badges && <XpProgress total={rewards.total} badges={rewards.badges} />}

          <section className="student-progress">
            <div className="progress-row">
              <span>Learning steps completed</span>
              <strong>{doneCount} of {steps.length}</strong>
            </div>
            <div className="progress-track"><span style={{ width: `${percent}%` }}></span></div>
          </section>

          <HomeworkList />

          {isStudent && <h2 className="admin-section-title">Learning Path</h2>}
          <p className="student-status">Answer the Pre-Survey 📋, read every subtopic 📖, solve the Case Study 📂, take the quiz 🧠, then answer the Post-Survey 📋. {isStudent ? 'A chapter is completed after all its steps.' : 'You can open everything. Students open the steps in this order.'}</p>
          {topics.length === 0 && <p>No chapters are available yet.</p>}
          <div className="topic-grid centered journey-grid">
            {topics.map((topic) => (
              <article className="topic-card" key={topic.id}>
                <TopicArt number={topic.topic_number} />
                <div className="topic-info">
                  <h3><Link to={`/student/topics/${topic.topic_number}`}>{topic.title}</Link></h3>
                  {topic.steps.length === 0 && <p className="student-status">Coming soon</p>}
                  <TopicSteps topic={topic} />
                  {topic.next && <Link className="topic-btn" to={topic.next.path}>{topic.next.action}</Link>}
                  {!topic.next && topic.steps.length > 0 && (
                    <Link className="topic-btn done" to={topic.steps.findLast((step) => step.kind !== 'survey').path}>✓ Chapter Completed</Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  )
}
