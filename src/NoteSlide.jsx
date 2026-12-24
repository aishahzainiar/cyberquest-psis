import { useState } from 'react'
import NoteFormat from './notes/NoteFormat'
import NoteVideo from './notes/NoteVideo'
import { FORMATS, formatOf, partsOf, videoOf } from './notes/formats'
import { lessonFor, pictureUrl } from './noteArt'

const KEY = 'cyberquest-flip-cards'
const saved = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

function FlipCard({ title, body, picture, flipped, onFlip }) {
  const url = pictureUrl(picture)

  return (
    <button type="button" className={`flip-card ${flipped ? 'flipped' : ''}`} aria-expanded={flipped} onClick={onFlip}>
      <span className="flip-inner">
        <span className="flip-face flip-front" aria-hidden={flipped}>
          <img src={url} alt="" />
          <strong>{title}</strong>
          <small>👆 Tap to flip</small>
        </span>
        <span className="flip-face flip-back" aria-hidden={!flipped}>
          <strong><img src={url} alt="" />{title}</strong>
          <span>{body}</span>
        </span>
      </span>
    </button>
  )
}

function FlipCards({ cards, seen, onSee }) {
  const [showing, setShowing] = useState(seen)
  return (
    <div className="flip-grid">
      {cards.map((card) => (
        <FlipCard key={card.index} {...card} flipped={Boolean(showing[card.index])} onFlip={() => { setShowing({ ...showing, [card.index]: !showing[card.index] }); onSee(card.index) }} />
      ))}
    </div>
  )
}

const Texts = ({ texts }) => texts.map(({ text }) => <p className="flip-text" key={text}>{text}</p>)

// One note. Every note has its own format, and a reader who likes simple cards can choose them instead.
export default function NoteSlide({ note, topicNumber, seen, onSee, onVideo }) {
  const [simple, setSimple] = useState(saved)
  const format = formatOf(note)
  const { cards, before, after } = partsOf(note)
  const video = videoOf(note)
  const picture = lessonFor(note.title).main

  function change() {
    try { localStorage.setItem(KEY, simple ? '0' : '1') } catch { /* the choice lasts until the page is closed */ }
    setSimple(!simple)
  }

  return (
    <section className="note-slide">
      <h2 tabIndex={-1}><img src={pictureUrl(picture)} alt="" />{note.title}</h2>
      <Texts texts={before} />
      {video && <NoteVideo sceneId={video} onEvent={onVideo} />}
      {format && (
        <div className="nf-top">
          {!simple && <span className="nf-badge">{FORMATS[format][0]} {FORMATS[format][1]}</span>}
          {!simple && <small>{FORMATS[format][2]}</small>}
          <button type="button" className="nf-switch" onClick={change}>{simple ? '✨ Show the fun version' : '🃏 Simple cards'}</button>
        </div>
      )}
      {format && (simple
        ? <FlipCards cards={cards} seen={seen} onSee={onSee} />
        : <NoteFormat format={format} cards={cards} seen={seen} onSee={onSee} topicNumber={topicNumber} title={note.title} picture={picture} />)}
      <Texts texts={after} />
    </section>
  )
}
