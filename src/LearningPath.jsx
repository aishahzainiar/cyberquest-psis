import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { fetchJourney } from './lib/journey'
import { fetchRewards } from './lib/rewards'
import TestCard from './TestCard'
import XpProgress from './XpProgress'
import TopicArt from './TopicArt'
import HomeworkList from './HomeworkList'
import ClassTime from './ClassTime'
import BossCard from './BossCard'
import NoClass from './NoClass'
import { TopicSteps } from './TopicSteps'
import './App.css'
import './Student.css'
import './MyClasses.css'

// The chapters of the class that a student has opened. Lecturers and admins see them without a class.
export default function LearningPath() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [rewards, setRewards] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchJourney(profile).then((result) => {
      if (mounted) setData(result)
    })
    fetchRewards(profile.id).then((result) => {
      if (mounted) setRewards(result)
    })
    return () => { mounted = false }
  }, [profile])

  const isStudent = profile.role === 'student'
  const topics = data?.topics ?? []
  const steps = topics.flatMap((topic) => topic.steps).filter((step) => !step.optional)
  const doneCount = steps.filter((step) => step.done).length
  const percent = steps.length ? Math.round((doneCount / steps.length) * 100) : 0

  if (data?.noClass) return <NoClass />
  return (
    <>
      {isStudent && <Link className="class-back" to="/student">← Back to My Dashboard</Link>}
      {isStudent ? data?.classItem && (
        <header className="admin-header">
          <div>
            <span className="admin-eyebrow">MY CLASS</span>
            <h1 translate="no">{data.classItem.full_name}</h1>
          </div>
          <ClassTime item={data.classItem} />
        </header>
      ) : (
        <header className="admin-header">
          <div>
            <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
            <h1>Learning Path 📚</h1>
            <p>{profile.user_id_number}</p>
          </div>
        </header>
      )}

      {!data && <p>Loading your dashboard...</p>}
      {data?.error && (
        <div className="student-error" role="alert">Could not load your dashboard: {data.error.message}</div>
      )}

      {data?.topics && (
        <>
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

          {isStudent && <BossCard />}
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
            <TestCard />
          </div>
        </>
      )}
    </>
  )
}
