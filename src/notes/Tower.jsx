import { useState } from 'react'
import { Panel, Picture } from './parts'
import { colorOf } from './formats'

export default function Tower({ cards, seen, onSee }) {
  const [at, setAt] = useState(-1)
  const pull = (index) => { setAt(index); onSee(index) }

  return (
    <div className="nf-split">
      <div className="nf-tower" style={{ '--n': cards.length }}>
        <div className="nf-tower-3d" aria-hidden="true">
          {cards.map(({ index, picture }) => (
            <div key={index} className={`nf-slab ${at === index ? 'out' : ''}`} style={{ ...colorOf(index), '--z': cards.length - 1 - index }} onClick={() => pull(index)}>
              <i></i><i></i><i><Picture of={picture} /></i>
            </div>
          ))}
        </div>
        <div className="nf-levels">
          {cards.map(({ index, title }) => (
            <button type="button" key={index} style={colorOf(index)} aria-pressed={at === index} onClick={() => pull(index)}>{seen[index] ? '✅ ' : ''}{title}</button>
          ))}
        </div>
      </div>
      <Panel card={cards[at]}>👈 Tap a level of the tower to pull it out.</Panel>
    </div>
  )
}
