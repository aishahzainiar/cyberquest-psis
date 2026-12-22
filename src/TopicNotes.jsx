import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { splitNote } from './lib/noteBlocks'
import { useMaximize } from './lib/useMaximize'
import { topicCard } from './topicCards'
import HeroSays from './HeroSays'
import NoteIntro from './NoteIntro'
import NoteSlide from './NoteSlide'
import PopQuiz from './PopQuiz'
import RewardNotice from './RewardNotice'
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
  const slides = topic.learning_notes.flatMap((note, index, notes) => {
    const isLastWithOrder = notes[index + 1]?.note_order !== note.note_order
    const quiz = isLastWithOrder && quizzes.data?.find((item) => item.after_note === note.note_order)
    return [
      { id: `intro-${note.id}`, intro: note, part: index + 1 },
      { id: note.id, note },
      ...(quiz ? [{ id: quiz.id, quiz }] : []),
    ]
  })
  return {
    error: progress.error,
    quizError: quizzes.error,
    topic,
    slides,
    done: Boolean(progress.data?.notes_completed),
  }
}

// The place where a student stopped is kept on this device.
function loadPlace(key, slideCount) {
  try {
    const { index, furthest } = JSON.parse(localStorage.getItem(key))
    if (index >= 0 && index <= furthest && furthest < slideCount) return { index, furthest }
  } catch {
    // Nothing saved yet, or storage is blocked.
  }
  return { index: 0, furthest: 0 }
}

function savePlace(key, place) {
  try {
    localStorage.setItem(key, JSON.stringify(place))
  } catch {
    // The slides still work without it.
  }
}

function Slides({ slides, parts, topicNumber, placeKey, freeToSkip, saving, onFinish }) {
  const [place, setPlace] = useState(() => loadPlace(placeKey, slides.length))
  const [showing, setShowing] = useState({}) // slide id -> cards facing up
  const [opened, setOpened] = useState({})   // slide id -> cards flipped at least once
  const [picked, setPicked] = useState({})   // quiz id -> options tried
  const [maximized, setMaximized] = useMaximize()
  const slideRef = useRef(null)
  const moved = useRef(false)

  const slide = slides[place.index]
  const isLast = place.index === slides.length - 1

  useEffect(() => {
    if (!moved.current) return
    slideRef.current.querySelector('h2').focus({ preventScroll: true })
    slideRef.current.scrollTop = 0 // when maximized, the deck itself scrolls
    slideRef.current.scrollIntoView({ block: 'start' })
  }, [place.index])

  function go(index) {
    const next = { index, furthest: Math.max(index, place.furthest) }
    moved.current = true
    setPlace(next)
    savePlace(placeKey, next)
  }

  function flip(card) {
    setShowing({ ...showing, [slide.id]: { ...showing[slide.id], [card]: !showing[slide.id]?.[card] } })
    setOpened({ ...opened, [slide.id]: { ...opened[slide.id], [card]: true } })
  }

  const cardCount = slide.note ? splitNote(slide.note.content).filter((block) => block.title).length : 0
  const openCount = Object.keys(opened[slide.id] ?? {}).length
  const tried = picked[slide.id] ?? []
  const finished = slide.quiz ? tried.includes(slide.quiz.correct_option) : openCount >= cardCount
  const canGoOn = freeToSkip || place.index < place.furthest || finished

  let hint = ''
  if (!canGoOn) {
    hint = slide.note
      ? `Flip every card to continue: ${openCount} of ${cardCount}`
      : 'Answer the pop quiz to continue'
  }

  return (
    <div className={`note-deck ${maximized ? 'maximized' : ''}`} ref={slideRef}>
      <section className="student-progress">
        <div className="progress-row">
          <span>Slide {place.index + 1} of {slides.length}</span>
          <strong>{Math.round(((place.index + 1) / slides.length) * 100)}%</strong>
          <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={maximized ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
            </svg>
            {maximized ? 'Minimize' : 'Maximize'}
          </button>
        </div>
        <div className="progress-track"><span style={{ width: `${((place.index + 1) / slides.length) * 100}%` }}></span></div>
      </section>

      {slide.intro && <NoteIntro key={slide.id} note={slide.intro} part={slide.part} parts={parts} color={topicCard(topicNumber)?.color ?? 'purple'} topicNumber={topicNumber} />}
      {slide.note && <NoteSlide key={slide.id} note={slide.note} showing={showing[slide.id] ?? {}} onFlip={flip} />}
      {slide.quiz && (
        <PopQuiz key={slide.id} quiz={slide.quiz} picked={tried} onPick={(option) => setPicked({ ...picked, [slide.id]: [...tried, option] })} />
      )}

      <div className="note-nav">
        <button className="secondary-btn" disabled={place.index === 0} onClick={() => go(place.index - 1)}>← Previous</button>
        <span role="status">{hint}</span>
        {isLast
          ? <button className="primary-btn" disabled={!canGoOn || saving} onClick={() => { setMaximized(false); onFinish() }}>{saving ? 'Saving...' : 'Finish Topic 🎉'}</button>
          : <button className="primary-btn" disabled={!canGoOn} onClick={() => go(place.index + 1)}>{slide.intro ? 'Start 🚀' : 'Next →'}</button>}
      </div>
    </div>
  )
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
        <Slides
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
          <div className="student-complete">
            <Link className="primary-btn" to={`/student/quiz/${topic.topic_number}`}>🧠 Take the Quiz</Link>
            <Link className="secondary-btn" to="/student/missions">🚀 Cyber Missions</Link>
            <button className="secondary-btn" onClick={() => setReading(true)}>📖 Read Again</button>
          </div>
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
