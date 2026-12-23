import { useState } from 'react'
import { topicCard } from '../topicCards'
import { Panel, Picture } from './parts'
import { colorOf } from './formats'

export default function Journey({ cards, seen, onSee, topicNumber }) {
  const [at, setAt] = useState(-1)
  const go = (index) => { setAt(index); onSee(index) }
  const last = at === cards.length - 1

  return (
    <div className="nf-journey">
      <ol style={{ '--n': cards.length }}>
        {cards.map(({ index, title, picture }) => {
          const open = seen[index] || index <= at + 1
          return (
            <li key={index} className={seen[index] ? 'been' : ''} style={colorOf(index)}>
              {(at === index || (at < 0 && index === 0)) && <Picture of={topicCard(topicNumber)?.hero.picture ?? '🤖'} className="nf-walker" />}
              <button type="button" disabled={!open} aria-current={at === index ? 'step' : undefined} onClick={() => go(index)}>
                <span>{open ? <Picture of={picture} /> : '🔒'}</span>
                <strong>{index + 1}. {title}</strong>
              </button>
            </li>
          )
        })}
      </ol>
      <Panel card={cards[at]}>🗺️ Your hero is ready. Start the journey!</Panel>
      <button type="button" className="secondary-btn nf-move" disabled={last} onClick={() => go(at + 1)}>{last ? '🏁 You reached the end!' : at < 0 ? '👣 Start the journey' : '👣 Move to the next stop'}</button>
    </div>
  )
}
