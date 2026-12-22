import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import RewardNotice from './RewardNotice'
import './App.css'
import './Student.css'

async function fetchTopic(topicNumber, studentId) {
  const { data: topic, error } = await supabase
    .from('topics')
    .select('id, topic_number, title, description, learning_notes(id, title, content)')
    .eq('topic_number', topicNumber)
    .eq('is_active', true)
    .order('note_order', { referencedTable: 'learning_notes' })
    .maybeSingle()
  if (error || !topic) return { error, topic }

  const { data: progress, error: progressError } = await supabase
    .from('learning_progress')
    .select('notes_completed')
    .eq('student_id', studentId)
    .eq('topic_id', topic.id)
    .maybeSingle()
  return { error: progressError, topic, done: Boolean(progress?.notes_completed) }
}

function TopicContent({ topicNumber }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    let mounted = true
    fetchTopic(topicNumber, profile.id).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [topicNumber, profile.id])

  async function setDone(done) {
    setSaving(true)
    setSaveError('')
    const { error } = await supabase
      .from('learning_progress')
      .upsert(
        { student_id: profile.id, topic_id: data.topic.id, notes_completed: done },
        { onConflict: 'student_id,topic_id' }
      )
    if (error) setSaveError(`Could not save your progress: ${error.message}`)
    else setData({ ...data, done })
    setSaving(false)
  }

  if (!data) return <p>Loading notes...</p>
  if (data.error) {
    return <div className="student-error" role="alert">Could not load this topic: {data.error.message}</div>
  }
  if (!data.topic) return <p>This topic was not found.</p>

  const { topic, done } = data
  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">TOPIC {String(topic.topic_number).padStart(2, '0')}</span>
          <h1>{topic.title}</h1>
          {topic.description && <p>{topic.description}</p>}
        </div>
      </header>

      {topic.learning_notes.length === 0 ? (
        <p>Notes for this topic are coming soon.</p>
      ) : (
        <>
          {topic.learning_notes.map((note) => (
            <article className="student-note" key={note.id}>
              <h2>{note.title}</h2>
              <div className="student-note-text">{note.content}</div>
            </article>
          ))}

          {saveError && <div className="student-error" role="alert">{saveError}</div>}
          <div className="student-complete">
            {done && <strong role="status">✅ Notes completed</strong>}
            <button className={done ? 'secondary-btn' : 'primary-btn'} disabled={saving} onClick={() => setDone(!done)}>
              {saving ? 'Saving...' : done ? 'Mark as not complete' : 'Mark as complete'}
            </button>
            <Link className="secondary-btn" to={`/student/quiz/${topic.topic_number}`}>🧠 Take the Quiz</Link>
          </div>
          {done && !saving && <RewardNotice studentId={profile.id} eventKey={`notes:${profile.id}:${topic.id}`} />}
        </>
      )}
    </>
  )
}

export default function TopicNotes() {
  const { topicNumber } = useParams()

  return (
    <>
      <Link className="student-back" to="/student">← Back to My Dashboard</Link>
      {/^\d{1,4}$/.test(topicNumber)
        ? <TopicContent key={topicNumber} topicNumber={topicNumber} />
        : <p>This topic was not found.</p>}
    </>
  )
}
