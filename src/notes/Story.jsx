import { useState } from 'react'
import { topicCard } from '../topicCards'
import { Body, Picture } from './parts'
import { colorOf } from './formats'

const REACTIONS = ['💜', '🔥', '😮', '💡']

export default function Story({ cards, onSee, topicNumber, title, picture }) {
  const [at, setAt] = useState(-1)
  const [hearts, setHearts] = useState([])
  const hero = topicCard(topicNumber)?.hero
  const card = cards[at]
  function go(to) {
    if (to < 0 || to >= cards.length) return
    setAt(to)
    onSee(to)
  }

  return (
    <div className="nf-phone" style={colorOf(Math.max(at, 0))}>
      <div className="nf-bars" aria-hidden="true">{cards.map((_, index) => <i key={index} className={index <= at ? 'on' : ''}></i>)}</div>
      {hero && <div className="nf-by"><Picture of={hero.picture} /><strong>{hero.name}</strong><small>{hero.role}</small></div>}
      <div className="nf-story" key={at} aria-live="polite">
        <Picture of={card?.picture ?? picture} className="nf-story-art" />
        <h3>{card?.title ?? title}</h3>
        {card
          ? <Body text={card.body} />
          : <button type="button" className="primary-btn" onClick={() => go(0)}>▶ Watch the story</button>}
      </div>
      <div className="nf-react">
        <button type="button" className="nf-side" aria-label="Previous story" disabled={at <= 0} onClick={() => go(at - 1)}>‹</button>
        {REACTIONS.map((emoji) => (
          <button type="button" key={emoji} aria-label="React" onClick={() => setHearts([...hearts.slice(-14), { id: (hearts.at(-1)?.id ?? 0) + 1, emoji }])}>{emoji}</button>
        ))}
        <button type="button" className="nf-side nf-on" aria-label="Next story" disabled={at === cards.length - 1} onClick={() => go(at + 1)}>›</button>
      </div>
      <div className="nf-hearts" aria-hidden="true">{hearts.map(({ id, emoji }) => <span key={id} style={{ left: `${20 + (id * 37) % 60}%` }}>{emoji}</span>)}</div>
    </div>
  )
}
