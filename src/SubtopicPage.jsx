import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { syllabusError } from './lib/journey'
import { makeSlides } from './lib/slides'
import { ALL_SUBTOPICS, subtopicOf, subtopicPath } from './syllabus'
import Activities from './Activities'
import HeroSays from './HeroSays'
import NoteDeck from './NoteDeck'
import RewardNotice from './RewardNotice'
import { NextStep } from './TopicSteps'
import './App.css'
import './Student.css'
import './FlipNotes.css'
import './Syllabus.css'

async function fetchSubtopic(topicNumber, code, studentId) {
  const { data: topic, error } = await supabase
    .from('topics')
    .select('id, topic_number, title, learning_notes(id, title, content, note_order, subtopic)')
    .eq('topic_number', topicNumber)
    .eq('is_active', true)
    .order('note_order', { referencedTable: 'learning_notes' })
    .maybeSingle()
  if (error || !topic) return { error: error && syllabusError(error), topic }

  const [progress, parts, quizzes] = await Promise.all([
    supabase
      .from('learning_progress')
      .select('notes_completed')
      .eq('student_id', studentId)
      .eq('topic_id', topic.id)
      .maybeSingle(),
    supabase.from('subtopic_progress').select('topic_id, subtopic').eq('student_id', studentId).eq('topic_id', topic.id),
    supabase
      .from('pop_quiz_questions')
      .select('id, after_note, question, options, correct_option')
      .eq('topic_id', topic.id),
  ])
  const failed = progress.error || parts.error
  if (failed) return { error: syllabusError(failed) }

  const notes = topic.learning_notes.filter((note) => note.subtopic === code)
  const chapterDone = Boolean(progress.data?.notes_completed)
  return {
    topic,
    notes,
    // Notes still work if the pop quizzes cannot be loaded.
    slides: makeSlides(notes, quizzes.data),
    quizError: quizzes.error,
    chapterDone,
    done: chapterDone || parts.data.some((row) => row.subtopic === code),
  }
}

// What the syllabus says about this subtopic.
function Outline({ points }) {
  if (points.length === 0) return null
  return (
    <section className="chapter-group">
      <h2><small>SYLLABUS</small> What you will learn</h2>
      <div className="subtopic-outline">
        {points.map(([number, text, items]) => (
          <article key={number}>
            <small>{number}</small>
            <h3>{text}</h3>
            {items.length > 0 && <ol>{items.map((item) => <li key={item}>{item}</li>)}</ol>}
          </article>
        ))}
      </div>
    </section>
  )
}

function SubtopicContent({ topicNumber, code }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [reading, setReading] = useState(true)
  const [reward, setReward] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const { name, aim, points } = subtopicOf(code)

  useEffect(() => {
    let mounted = true
    fetchSubtopic(topicNumber, code, profile.id).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [topicNumber, code, profile.id])

  if (!data) return <p>Loading notes...</p>
  if (data.error) {
    return <div className="student-error" role="alert">Could not load this subtopic: {data.error.message}</div>
  }
  if (!data.topic) return <p>This chapter was not found.</p>

  const { topic, notes, slides, done, chapterDone, quizError } = data
  const place = ALL_SUBTOPICS.findIndex((item) => item.code === code)
  const before = ALL_SUBTOPICS[place - 1]
  const after = place >= 0 ? ALL_SUBTOPICS[place + 1] : null

  async function finish() {
    setSaving(true)
    setSaveError('')
    const { data: finished, error } = done
      ? { data: chapterDone }
      : await supabase.rpc('finish_subtopic', { p_topic: topic.id, p_subtopic: code })
    if (error) {
      setSaveError(`Could not save your progress: ${syllabusError(error).message}`)
    } else {
      setReward(finished && !chapterDone)
      setData({ ...data, done: true, chapterDone: finished })
      setReading(false)
      window.scrollTo(0, 0)
    }
    setSaving(false)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">CHAPTER {topic.topic_number} · {topic.title.toUpperCase()}</span>
          <h1>{code} {name}</h1>
          {aim && <p>{aim}</p>}
        </div>
      </header>

      {slides.length === 0 && <p>Notes for this subtopic are coming soon.</p>}
      {quizError && <div className="student-error" role="alert">Could not load the pop quizzes: {quizError.message}</div>}
      {saveError && <div className="student-error" role="alert">{saveError}</div>}

      {slides.length > 0 && reading && (
        <NoteDeck
          slides={slides}
          parts={notes.length}
          topicNumber={topic.topic_number}
          name={code}
          placeKey={`cyberquest-slides-${profile.id}-${topic.id}-${code}`}
          freeToSkip={done || profile.role !== 'student'}
          saving={saving}
          onFinish={finish}
        />
      )}

      {slides.length > 0 && !reading && (
        <>
          <section className="quiz-score" role="status">
            <span>🎉</span>
            <div>
              <h2>{code} completed!</h2>
              <p>{chapterDone ? `You have read all the notes of chapter ${topic.topic_number}. Ready to use what you have learned?` : 'Great! Keep going with the next subtopic.'}</p>
            </div>
          </section>
          {chapterDone && <HeroSays topicNumber={topic.topic_number} />}
          {reward && <RewardNotice studentId={profile.id} eventKey={`notes:${profile.id}:${topic.id}`} />}
          <NextStep topicNumber={topic.topic_number}>
            <button className="secondary-btn" onClick={() => setReading(true)}>📖 Read Again</button>
          </NextStep>
        </>
      )}

      <Outline points={points} />
      <Activities chapter={topic.topic_number} code={code} />

      <nav className="subtopic-nav" aria-label="Subtopics">
        {before && <Link className="secondary-btn" to={subtopicPath(before.code)}>← {before.code} {before.name}</Link>}
        {after && <Link className="secondary-btn" to={subtopicPath(after.code)}>{after.code} {after.name} →</Link>}
      </nav>
    </>
  )
}

export default function SubtopicPage() {
  const { topicNumber, code } = useParams()

  return (
    <>
      <Link className="student-back" to={`/student/topics/${topicNumber}`}>← Back to Chapter {topicNumber}</Link>
      {/^\d{1,4}$/.test(topicNumber) && new RegExp(`^${topicNumber}\\.\\d{1,3}$`).test(code)
        ? <SubtopicContent key={code} topicNumber={topicNumber} code={code} />
        : <p>This subtopic was not found.</p>}
    </>
  )
}
