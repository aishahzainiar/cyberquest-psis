import { Body, Picture } from './parts'
import { colorOf } from './formats'

const SOUNDS = ['BAM!', 'ZAP!', 'BOOM!', 'POW!', 'WHOOSH!', 'CLICK!']

export default function Comic({ cards, seen, onSee }) {
  return (
    <div className="nf-comic">
      {cards.map((card) => (
        <article key={card.index} className={seen[card.index] ? 'shown' : ''} style={colorOf(card.index)}>
          {seen[card.index]
            ? (
              <>
                <h3>{card.title}</h3>
                <div className="nf-speech"><Body text={card.body} /></div>
                <Picture of={card.picture} className="nf-comic-art" />
                <span className="nf-sound" aria-hidden="true" translate="no">{SOUNDS[card.index % SOUNDS.length]}</span>
              </>
            )
            : (
              <button type="button" onClick={() => onSee(card.index)}>
                <span aria-hidden="true">{card.index + 1}</span>
                <strong>{card.title}</strong>
                <small>👆 What happens here?</small>
              </button>
            )}
        </article>
      ))}
    </div>
  )
}
