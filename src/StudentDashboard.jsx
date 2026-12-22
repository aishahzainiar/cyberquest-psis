import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { fetchRewards } from './lib/rewards'
import XpProgress from './XpProgress'
import { topicCards } from './topicCards'
import './App.css'
import './Student.css'

async function fetchDashboard(studentId) {
  const [topics, progress, enrolments] = await Promise.all([
    supabase
      .from('topics')
      .select('id, topic_number, title, learning_notes(count)')
      .eq('is_active', true)
      .order('topic_number'),
    supabase.from('learning_progress').select('topic_id').eq('student_id', studentId).eq('notes_completed', true),
    supabase.from('student_enrolments').select('classes(class_name)').eq('student_id', studentId),
  ])
  const error = topics.error || progress.error || enrolments.error
  if (error) return { error }

  const completed = progress.data.map((row) => row.topic_id)
  return {
    topics: topics.data.map((topic) => ({
      ...topic,
      noteCount: topic.learning_notes[0]?.count ?? 0,
      done: completed.includes(topic.id),
    })),
    classNames: enrolments.data.map((row) => row.classes?.class_name).filter(Boolean).sort().join(', '),
  }
}

function topicStatus(topic) {
  if (topic.done) return '✅ Notes completed'
  if (topic.noteCount === 0) return 'Notes coming soon'
  return `📖 ${topic.noteCount} note${topic.noteCount === 1 ? '' : 's'} to read`
}

export default function StudentDashboard() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [rewards, setRewards] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchDashboard(profile.id).then((result) => {
      if (mounted) setData(result)
    })
    fetchRewards(profile.id).then((result) => {
      if (mounted) setRewards(result)
    })
    return () => { mounted = false }
  }, [profile.id])

  const topics = data?.topics ?? []
  const doneCount = topics.filter((topic) => topic.done).length
  const percent = topics.length ? Math.round((doneCount / topics.length) * 100) : 0

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">STUDENT PORTAL</span>
          <h1>Hi, {profile.full_name}! 👋</h1>
          <p>
            {profile.user_id_number}
            {data?.topics && ` · ${data.classNames || 'Not enrolled in a class yet. Ask your lecturer or administrator.'}`}
          </p>
        </div>
      </header>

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
              <span>Topic notes completed</span>
              <strong>{doneCount} of {topics.length}</strong>
            </div>
            <div className="progress-track"><span style={{ width: `${percent}%` }}></span></div>
          </section>

          <h2 className="admin-section-title">Learning Topics</h2>
          {topics.length === 0 && <p>No topics are available yet.</p>}
          <div className="topic-grid student-topics">
            {topics.map((topic) => {
              const card = topicCards.find((item) => item.number === topic.topic_number)
              return (
                <article className="topic-card" key={topic.id}>
                  <div className={`topic-art ${card?.color ?? 'purple'}`}>
                    <span className="topic-number">{String(topic.topic_number).padStart(2, '0')}</span>
                    <span className="topic-icon">{card?.icon ?? '📘'}</span>
                  </div>
                  <div className="topic-info">
                    <h3>{topic.title}</h3>
                    <p className="student-status">{topicStatus(topic)}</p>
                    <Link className="topic-btn" to={`/student/topics/${topic.topic_number}`}>
                      {topic.done ? 'Review Notes →' : 'Start Learning →'}
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
