import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { bestByTopic, percentOf } from './lib/quizAttempts'
import { topicCards } from './topicCards'
import './App.css'
import './Student.css'

async function fetchArena(studentId) {
  const [topics, attempts] = await Promise.all([
    supabase
      .from('topics')
      .select('id, topic_number, title, quiz_questions(id)')
      .eq('is_active', true)
      .eq('quiz_questions.is_active', true)
      .order('topic_number'),
    supabase
      .from('quiz_attempts')
      .select('topic_id, status, score, max_score')
      .eq('student_id', studentId),
  ])
  const error = topics.error || attempts.error
  return error ? { error } : { topics: topics.data, attempts: attempts.data }
}

export default function QuizArena() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchArena(profile.id).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [profile.id])

  const best = bestByTopic(data?.attempts ?? [])

  function buttonLabel(topicId) {
    if (data.attempts.some((item) => item.topic_id === topicId && item.status === 'in_progress')) return 'Continue Quiz →'
    return best[topicId] ? 'Try Again →' : 'Start Quiz →'
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">STUDENT PORTAL</span>
          <h1>Quiz Arena 🧠</h1>
          <p>Think fast. Score high! You can try each quiz again to beat your best score.</p>
        </div>
      </header>

      {!data && <p>Loading quizzes...</p>}
      {data?.error && <div className="student-error" role="alert">Could not load quizzes: {data.error.message}</div>}

      {data?.topics && (
        <div className="topic-grid student-topics">
          {data.topics.map((topic) => {
            const card = topicCards.find((item) => item.number === topic.topic_number)
            const count = topic.quiz_questions.length
            const top = best[topic.id]
            return (
              <article className="topic-card" key={topic.id}>
                <div className={`topic-art ${card?.color ?? 'purple'}`}>
                  <span className="topic-number">{String(topic.topic_number).padStart(2, '0')}</span>
                  <span className="topic-icon">{card?.icon ?? '📘'}</span>
                </div>
                <div className="topic-info">
                  <h3>{topic.title}</h3>
                  <p className="student-status">
                    {count === 0 ? 'Quiz coming soon' : `${count} questions`}
                    {top && ` · 🏆 Best: ${Number(top.score)}/${Number(top.max_score)} (${percentOf(top)}%)`}
                  </p>
                  {count > 0 && (
                    <Link className="topic-btn" to={`/student/quiz/${topic.topic_number}`}>{buttonLabel(topic.id)}</Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
