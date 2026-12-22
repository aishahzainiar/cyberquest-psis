import { splitNote } from './lib/noteBlocks'
import { cardPicture, lessonFor, pictureUrl } from './noteArt'

function FlipCard({ title, body, flipped, onFlip }) {
  const picture = pictureUrl(cardPicture(title))

  return (
    <button type="button" className={`flip-card ${flipped ? 'flipped' : ''}`} aria-expanded={flipped} onClick={onFlip}>
      <span className="flip-inner">
        <span className="flip-face flip-front" aria-hidden={flipped}>
          <img src={picture} alt="" />
          <strong translate="no">{title}</strong>
          <small>👆 Tap to flip</small>
        </span>
        <span className="flip-face flip-back" aria-hidden={!flipped}>
          <strong translate="no"><img src={picture} alt="" />{title}</strong>
          <span>{body}</span>
        </span>
      </span>
    </button>
  )
}

export default function NoteSlide({ note, showing, onFlip }) {
  return (
    <section className="note-slide">
      <h2 tabIndex={-1}><img src={pictureUrl(lessonFor(note.title).main)} alt="" />{note.title}</h2>
      <div className="flip-grid">
        {splitNote(note.content).map((block, index) => block.title
          ? <FlipCard key={index} {...block} flipped={Boolean(showing[index])} onFlip={() => onFlip(index)} />
          : <p className="flip-text" key={index}>{block.text}</p>)}
      </div>
    </section>
  )
}
