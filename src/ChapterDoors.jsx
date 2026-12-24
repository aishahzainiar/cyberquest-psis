import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Hero3D from './Hero3D'
import { pictureUrl } from './noteArt'
import { playSound } from './lib/sound'
import { bySubtopic, chapterOf, CHAPTERS } from './syllabus'
import { topicCard } from './topicCards'
import './ChapterDoors.css'

const MOODS = { idle: { name: 'idle' }, wave: { name: 'wave' }, power: { name: 'power' } }

function remembered(place) {
  try { return Number(sessionStorage.getItem(`cyberquest-door-${place}`)) } catch { return 0 }
}
function remember(place, number) {
  try { sessionStorage.setItem(`cyberquest-door-${place}`, number) } catch { /* the doors are closed next time */ }
}

// The five chapters as doors, each with its hero (simulations, quiz games, labs and games). A click opens one, and its items drop down.
// The open door is remembered, so a student comes back to the same chapter. ?chapter=2 opens one too.
//   place      a name for this page
//   items      each with a subtopic
//   status     (items of a chapter) => { text, part }, with part from 0 to 1 for the bar, if there is one
//   children   (item) => a ChapterTile
export default function ChapterDoors({ place, items, status, children }) {
  const [params] = useSearchParams()
  const [open, setOpen] = useState(() => Number(params.get('chapter')) || remembered(place))
  const [near, setNear] = useState(0) // the door below the mouse
  const doors = useRef(null)
  const clicked = useRef(false)
  const chapters = CHAPTERS.map((chapter) => ({ ...chapter, items: items.filter((item) => chapterOf(item.subtopic) === chapter.number).sort(bySubtopic) }))
    .filter((chapter) => chapter.items.length > 0)

  // The dropdown must be on the screen, without hiding its door.
  useEffect(() => {
    if (!open || !clicked.current) return undefined
    const timer = setTimeout(() => {
      const door = doors.current?.querySelector('[aria-expanded=true]')?.getBoundingClientRect()
      const drop = doors.current?.querySelector('.door-drop')?.getBoundingClientRect()
      if (!door || !drop) return
      const bar = document.querySelector('.side-topbar')?.getBoundingClientRect().height ?? 0
      const above = door.top - bar - 14
      const below = drop.bottom + 14 - window.innerHeight
      if (above < 0 || below > 0) window.scrollBy({ top: above < 0 ? above : Math.min(above, below), behavior: 'smooth' })
    }, 340) // when the doors have their new height
    return () => clearTimeout(timer)
  }, [open])

  function choose(number) {
    const next = open === number ? 0 : number
    clicked.current = true
    playSound(next ? 'shield' : 'page')
    setOpen(next)
    remember(place, next)
  }

  const isOpen = chapters.some(({ number }) => number === open)
  return (
    <div className={`doors ${isOpen ? 'has-open' : ''}`} ref={doors}>
      {chapters.map((chapter, i) => {
        const { number, title } = chapter
        const card = topicCard(number)
        const { text, part } = status(chapter.items)
        const here = open === number
        return [
          <button
            type="button" key={number} className={`door is-${card.color} ${here ? 'is-open' : ''}`} style={{ '--at': i }}
            aria-expanded={here} aria-controls={here ? `door-${place}-${number}` : undefined}
            onClick={() => choose(number)} onPointerEnter={() => setNear(number)} onPointerLeave={() => setNear(0)}
          >
            <span className="door-stage" aria-hidden="true">
              <i className="door-ring"></i>
              <Hero3D number={number} view="bust" mood={here ? MOODS.power : near === number ? MOODS.wave : MOODS.idle} />
            </span>
            <span className="door-words">
              <small>CHAPTER {number}</small>
              <strong>{title}</strong>
              <span className="door-status">{text}</span>
              {part !== undefined && <span className="door-bar"><i style={{ width: `${part * 100}%` }}></i></span>}
            </span>
            <span className="door-arrow" aria-hidden="true">▾</span>
          </button>,
          here && (
            <section key={`drop-${number}`} id={`door-${place}-${number}`} className={`door-drop is-${card.color}`} style={{ '--at': i }} aria-label={title}>
              <div className={`door-tiles ${chapter.items.length < 4 ? 'is-few' : chapter.items.length > 10 ? 'is-many' : ''}`}>{chapter.items.map(children)}</div>
            </section>
          ),
        ]
      })}
      {!isOpen && <p className="doors-hint">👆 Tap a chapter to open it</p>}
    </div>
  )
}

// One simulation, lab or game in the dropdown. The whole tile is the link.
export function ChapterTile({ to, color, picture, subtopic, title, tagline, facts = [], badge, part, done, action }) {
  return (
    <Link className={`door-tile is-${color} ${done ? 'is-done' : ''}`} to={to}>
      <span className="door-picture"><img src={pictureUrl(picture)} alt="" />{subtopic && <small>{subtopic}</small>}</span>
      <span className="door-about">
        <strong>{title}{badge && <em>{badge}</em>}</strong>
        <span>{tagline}</span>
        {facts.length > 0 && <span className="door-facts">{facts.map((fact) => <b key={fact}>{fact}</b>)}</span>}
        {part > 0 && <span className="door-bar"><i style={{ width: `${part * 100}%` }}></i></span>}
      </span>
      <span className="door-go" title={action}><span aria-hidden="true">{done ? '✓' : '▶'}</span><span className="door-hidden">{action}</span></span>
    </Link>
  )
}
