import { Body, Picture } from './parts'
import { colorOf } from './formats'

export default function Boxes({ cards, seen, onSee }) {
  return (
    <div className="nf-boxes">
      {cards.map((card) => (seen[card.index]
        ? (
          <article key={card.index} style={colorOf(card.index)}>
            <div className="nf-prize"><Picture of={card.picture} /></div>
            <h3>{card.title}</h3>
            <Body text={card.body} />
          </article>
        )
        : (
          <button type="button" key={card.index} style={colorOf(card.index)} onClick={() => onSee(card.index)}>
            <span className="nf-box" aria-hidden="true"><i></i><b>?</b></span>
            <strong>{card.title}</strong>
            <small>👆 Tap to open</small>
          </button>
        )))}
    </div>
  )
}
