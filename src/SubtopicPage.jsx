import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { playSound } from './lib/sound'
import { syllabusError } from './lib/journey'
import { fetchCurrentClass } from './lib/myClass'
import { makeSlides } from './lib/slides'
import { ALL_SUBTOPICS, subtopicOf, subtopicPath } from './syllabus'
import AttemptStart from './AttemptStart'
import HeroSays from './HeroSays'
import NoteDeck from './NoteDeck'
import RewardNotice from './RewardNotice'
import { NextStep, StepGate } from './TopicSteps'
import './App.css'
import './Student.css'
import './FlipNotes.css'
import './Syllabus.css'

async function fetchSubtopic(topicNumber, code, { id: studentId, role }) {
  const { data: topic, error } = await supabase
    .from('topics')
    .select('id, topic_number, title, learning_notes(id, title, content, note_order, subtopic)')
    .eq('topic_number', topicNumber)
    .eq('is_active', true)
    .order('note_order', { referencedTable: 'learning_notes' })
    .maybeSingle()
  if (error || !topic) return { error: error && syllabusError(error), topic }

  const [progress, parts, quizzes, current] = await Promise.all([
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
    role === 'student' ? fetchCurrentClass() : {},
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
    classId: current.item?.id ?? '', // a new class starts at the first slide
    chapterDone,
    done: chapterDone || parts.data.some((row) => row.subtopic === code),
  }
}

function SubtopicContent({ topicNumber, code }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [reading, setReading] = useState(true)
  const [reward, setReward] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const { name, aim } = subtopicOf(code)

  useEffect(() => {
    let mounted = true
    fetchSubtopic(topicNumber, code, profile).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [topicNumber, code, profile])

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
      playSound('win')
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

      {slides.length > 0 && reading && <AttemptStart kind="notes" item={code} />}
      {slides.length > 0 && reading && (
        <NoteDeck
          slides={slides}
          parts={notes.length}
          topicNumber={topic.topic_number}
          name={code}
          placeKey={`cyberquest-slides-${profile.id}-${topic.id}-${code}-${data.classId}`}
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
        ? <StepGate key={code} topicNumber={topicNumber} kind="notes" id={code}><SubtopicContent topicNumber={topicNumber} code={code} /></StepGate>
        : <p>This subtopic was not found.</p>}
    </>
  )
}
