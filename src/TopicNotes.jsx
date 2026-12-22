import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { makeSlides, savePlace } from './lib/slides'
import HeroSays from './HeroSays'
import HomeLink from './HomeLink'
import NoteDeck from './NoteDeck'
import RewardNotice from './RewardNotice'
import { NextStep } from './TopicSteps'
import './App.css'
import './Student.css'
import './FlipNotes.css'

async function fetchTopic(topicNumber, studentId) {
  const { data: topic, error } = await supabase
    .from('topics')
    .select('id, topic_number, title, description, learning_notes(id, title, content, note_order)')
    .eq('topic_number', topicNumber)
    .eq('is_active', true)
    .order('note_order', { referencedTable: 'learning_notes' })
    .maybeSingle()
  if (error || !topic) return { error, topic }

  const [progress, quizzes] = await Promise.all([
    supabase
      .from('learning_progress')
      .select('notes_completed')
      .eq('student_id', studentId)
      .eq('topic_id', topic.id)
      .maybeSingle(),
    supabase
      .from('pop_quiz_questions')
      .select('id, after_note, question, options, correct_option')
      .eq('topic_id', topic.id),
  ])

  // Notes still work if the pop quizzes cannot be loaded.
  const slides = makeSlides(topic.learning_notes, quizzes.data)
  return {
    error: progress.error,
    quizError: quizzes.error,
    topic,
    slides,
    done: Boolean(progress.data?.notes_completed),
  }
}

function TopicContent({ topicNumber }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [reading, setReading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    let mounted = true
    fetchTopic(topicNumber, profile.id).then((result) => {
      if (!mounted) return
      setData(result)
      setReading(!result.done)
    })
    return () => { mounted = false }
  }, [topicNumber, profile.id])

  if (!data) return <p>Loading notes...</p>
  if (data.error) {
    return <div className="student-error" role="alert">Could not load this topic: {data.error.message}</div>
  }
  if (!data.topic) return <p>This topic was not found.</p>

  const { topic, slides, done, quizError } = data
  const placeKey = `cyberquest-slides-${profile.id}-${topic.id}`

  async function finish() {
    setSaving(true)
    setSaveError('')
    const { error } = done
      ? {}
      : await supabase
        .from('learning_progress')
        .upsert(
          { student_id: profile.id, topic_id: topic.id, notes_completed: true },
          { onConflict: 'student_id,topic_id' }
        )
    if (error) {
      setSaveError(`Could not save your progress: ${error.message}`)
    } else {
      savePlace(placeKey, { index: 0, furthest: 0 })
      setData({ ...data, done: true })
      setReading(false)
      window.scrollTo(0, 0)
    }
    setSaving(false)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">TOPIC {String(topic.topic_number).padStart(2, '0')}</span>
          <h1>{topic.title}</h1>
          {topic.description && <p>{topic.description}</p>}
        </div>
      </header>

      {slides.length === 0 && <p>Notes for this topic are coming soon.</p>}
      {quizError && <div className="student-error" role="alert">Could not load the pop quizzes: {quizError.message}</div>}
      {saveError && <div className="student-error" role="alert">{saveError}</div>}

      {slides.length > 0 && reading && (
        <NoteDeck
          slides={slides}
          parts={topic.learning_notes.length}
          topicNumber={topic.topic_number}
          placeKey={placeKey}
          freeToSkip={done}
          saving={saving}
          onFinish={finish}
        />
      )}

      {slides.length > 0 && !reading && (
        <>
          <section className="quiz-score" role="status">
            <span>🎉</span>
            <div>
              <h2>Topic notes completed!</h2>
              <p>Ready to use what you have learned?</p>
            </div>
          </section>
          <HeroSays topicNumber={topic.topic_number} />
          <RewardNotice studentId={profile.id} eventKey={`notes:${profile.id}:${topic.id}`} />
          <NextStep topicNumber={topic.topic_number}>
            <button className="secondary-btn" onClick={() => setReading(true)}>📖 Read Again</button>
          </NextStep>
        </>
      )}
    </>
  )
}

export default function TopicNotes() {
  const { topicNumber } = useParams()

  return (
    <>
      <HomeLink className="student-back" before="← Back to" />
      {/^\d{1,4}$/.test(topicNumber)
        ? <TopicContent key={topicNumber} topicNumber={topicNumber} />
        : <p>This topic was not found.</p>}
    </>
  )
}
