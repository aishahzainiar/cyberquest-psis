import { useState } from 'react'
import { Body, Picture } from './parts'
import { colorOf } from './formats'

export default function Dex({ cards, seen, onSee }) {
  const [at, setAt] = useState(-1)
  const card = cards[at]
  const found = cards.filter(({ index }) => seen[index]).length

  return (
    <div className="nf-dex">
      <div className="nf-dex-screen" style={colorOf(Math.max(at, 0))} aria-live="polite">
        <header><i></i><i></i><i></i><strong>SCANNER</strong><span>{found} / {cards.length}</span></header>
        {card
          ? (
            <div className="nf-dex-found" key={at}>
              <div className="nf-dex-stage"><Picture of={card.picture} /><span aria-hidden="true"></span></div>
              <small translate="no">#{String(at + 1).padStart(3, '0')}</small>
              <h3>{card.title}</h3>
              <Body text={card.body} />
            </div>
          )
          : <p className="nf-empty">📡 Something is hiding here. Tap a shadow to scan it.</p>}
      </div>
      <div className="nf-dex-grid">
        {cards.map(({ index, title, picture }) => (
          <button type="button" key={index} className={seen[index] ? 'found' : ''} aria-pressed={at === index} onClick={() => { setAt(index); onSee(index) }}>
            <Picture of={picture} />
            <strong>{seen[index] ? title : '???'}</strong>
          </button>
        ))}
      </div>
    </div>
  )
}
