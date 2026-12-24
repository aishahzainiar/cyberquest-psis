import { useCallback, useEffect, useRef, useState } from 'react'
import { splitNote } from './lib/noteBlocks'
import { loadPlace, savePlace } from './lib/slides'
import { useMaximize } from './lib/useMaximize'
import { playSound } from './lib/sound'
import { topicCard } from './topicCards'
import HeroBuddy from './HeroBuddy'
import NoteIntro from './NoteIntro'
import NoteSlide from './NoteSlide'
import PopQuiz from './PopQuiz'
import './App.css'
import './Student.css'
import './FlipNotes.css'

export default function NoteDeck({ slides, parts, topicNumber, name = 'Chapter', placeKey, freeToSkip, saving, onFinish }) {
  const [place, setPlace] = useState(() => loadPlace(placeKey, slides.length))
  const [opened, setOpened] = useState({})   // slide id -> cards opened at least once
  const [picked, setPicked] = useState({})   // quiz id -> options tried
  const [maximized, setMaximized] = useMaximize()
  const [news, setNews] = useState(null)     // what the hero reacts to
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

  const tell = useCallback((say, mood) => setNews({ say, mood: { name: mood } }), [])
  const onVideo = useCallback((event) => {
    if (event === 'end') tell('Now you know how it happens! Open everything below to learn more.', 'happy')
    else tell('Watch closely...', 'think')
  }, [tell])

  function go(index) {
    const next = { index, furthest: Math.max(index, place.furthest) }
    moved.current = true
    playSound('page')
    setNews(null)
    setPlace(next)
    savePlace(placeKey, next)
  }

  function see(card) {
    if (!opened[slide.id]?.[card]) {
      playSound('open')
      if (openCount + 1 >= cardCount) tell('You opened everything. Well done!', 'happy')
      else tell(`Good! ${openCount + 1} of ${cardCount} opened.`, 'wave')
    }
    setOpened((old) => ({ ...old, [slide.id]: { ...old[slide.id], [card]: true } }))
  }

  function pick(option) {
    playSound(option === slide.quiz.correct_option ? 'right' : 'wrong')
    if (option === slide.quiz.correct_option) tell('Yes! That is right!', 'happy')
    else tell('Not that one. Try again, I believe in you!', 'no')
    setPicked({ ...picked, [slide.id]: [...tried, option] })
  }

  const cardCount = slide.note ? splitNote(slide.note.content).filter((block) => block.title).length : 0
  const openCount = Object.keys(opened[slide.id] ?? {}).length
  const tried = picked[slide.id] ?? []
  const finished = slide.quiz ? tried.includes(slide.quiz.correct_option) : openCount >= cardCount
  const canGoOn = freeToSkip || place.index < place.furthest || finished

  let hint = ''
  if (!canGoOn) {
    hint = slide.note
      ? `Open everything to continue: ${openCount} of ${cardCount}`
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

      <HeroBuddy topicNumber={topicNumber} slide={slide} opened={opened[slide.id] ?? {}} tried={tried} news={news} />

      {slide.intro && <NoteIntro key={slide.id} note={slide.intro} part={slide.part} parts={parts} color={topicCard(topicNumber)?.color ?? 'purple'} />}
      {slide.note && <NoteSlide key={slide.id} note={slide.note} topicNumber={topicNumber} seen={opened[slide.id] ?? {}} onSee={see} onVideo={onVideo} />}
      {slide.quiz && (
        <PopQuiz key={slide.id} quiz={slide.quiz} picked={tried} onPick={pick} />
      )}

      <div className="note-nav">
        <button className="secondary-btn" disabled={place.index === 0} onClick={() => go(place.index - 1)}>← Previous</button>
        <span role="status">{hint}</span>
        {isLast
          ? <button className="primary-btn" disabled={!canGoOn || saving} onClick={() => { setMaximized(false); onFinish() }}>{saving ? 'Saving...' : `Finish ${name} 🎉`}</button>
          : <button className="primary-btn" disabled={!canGoOn} onClick={() => go(place.index + 1)}>{slide.intro ? 'Start 🚀' : 'Next →'}</button>}
      </div>
    </div>
  )
}
