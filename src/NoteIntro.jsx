import { splitNote } from './lib/noteBlocks'
import HeroSays from './HeroSays'
import { FORMATS, formatOf } from './notes/formats'
import { cardPicture, lessonFor, pictureUrl } from './noteArt'

// The opening slide of each subtopic.
export default function NoteIntro({ note, part, parts, color, topicNumber }) {
  const { intro, main, extras } = lessonFor(note.title)
  const cards = splitNote(note.content).filter((block) => block.title)

  const format = FORMATS[formatOf(note)]

  return (
    <section className={`note-intro ${color}`}>
      <div className="note-intro-copy">
        <span className="note-part">PART {part} OF {parts}</span>
        {format && <span className="note-part note-part-format">{format[0]} {format[1]}</span>}
        <h2 tabIndex={-1}>{note.title}</h2>
        <HeroSays topicNumber={topicNumber}>{intro}</HeroSays>
        {cards.length > 0 && (
          <>
            <strong>What you will explore</strong>
            <ul>
              {cards.map((card, index) => (
                <li key={index}><img src={pictureUrl(cardPicture(card.title))} alt="" />{card.title.replace(/^\d+\.\s*/, '')}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="note-scene" aria-hidden="true">
        <span className="note-ring"></span>
        <img className="scene-main" src={pictureUrl(main)} alt="" />
        {extras.map((emoji, index) => <img className={`scene-extra extra-${index + 1}`} key={emoji} src={pictureUrl(emoji)} alt="" />)}
      </div>
    </section>
  )
}
