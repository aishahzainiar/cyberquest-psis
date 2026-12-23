import { useState } from 'react'
import { Body, Picture } from './parts'
import { colorOf } from './formats'

// Leaf 0 is the cover. The front of every other leaf has the text of a card, and the leaf before it
// has the picture on its back, so an open book shows both.
export default function Book({ cards, onSee, title, picture }) {
  const [at, setAt] = useState(0)
  function turn(to) {
    if (to < 0 || to > cards.length) return
    setAt(to)
    if (to > 0) onSee(to - 1)
  }
  const leaf = (index) => ({ className: `nf-leaf ${index < at ? 'turned' : ''}`, inert: index !== at, style: { ...colorOf(index), zIndex: index < at ? index : cards.length + 1 - index } })

  return (
    <div className="nf-book-area">
      <div className={`nf-book ${at > 0 ? 'open' : ''}`}>
        <div {...leaf(0)}>
          <button type="button" className="nf-page nf-cover" onClick={() => turn(1)}>
            <Picture of={picture} />
            <strong>{title}</strong>
            <small>👆 Tap to open the book</small>
          </button>
          <div className="nf-page nf-art" style={colorOf(0)}><Picture of={cards[0].picture} /><strong>{cards[0].title}</strong></div>
        </div>
        {cards.map((card, index) => (
          <div key={index} {...leaf(index + 1)}>
            <div className="nf-page nf-text">
              <h3><Picture of={card.picture} />{card.title}</h3>
              <Body text={card.body} />
              <small className="nf-page-number">{index + 1}</small>
            </div>
            <div className="nf-page nf-art" style={colorOf(index + 1)}>
              {cards[index + 1] && <><Picture of={cards[index + 1].picture} /><strong>{cards[index + 1].title}</strong></>}
            </div>
          </div>
        ))}
      </div>
      <div className="nf-steps">
        <button type="button" className="secondary-btn" disabled={at === 0} onClick={() => turn(at - 1)}>↩ Page back</button>
        <span>{at} / {cards.length}</span>
        <button type="button" className="secondary-btn" disabled={at === cards.length} onClick={() => turn(at + 1)}>Turn the page 📖</button>
      </div>
    </div>
  )
}
