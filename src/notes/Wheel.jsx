import { useEffect, useRef, useState } from 'react'
import { Panel, Picture } from './parts'
import { colorOf, isCalm } from './formats'
import { playSound } from '../lib/sound'

const SPIN = 2200 // milliseconds, the same as in NoteFormats.css

export default function Wheel({ cards, seen, onSee }) {
  const [at, setAt] = useState(-1)
  const [turn, setTurn] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const timer = useRef(0)
  const part = 360 / cards.length
  useEffect(() => () => clearTimeout(timer.current), [])

  function stopAt(index) {
    if (spinning) return
    const stop = () => { setSpinning(false); setAt(index); onSee(index) }
    // Three full turns, and then on to the middle of the part.
    setTurn((old) => old - 1080 - ((((old + index * part) % 360) + 360) % 360))
    if (isCalm()) { stop(); return }
    setSpinning(true)
    playSound('spin')
    timer.current = setTimeout(stop, SPIN)
  }
  const spin = () => stopAt(cards.find(({ index }) => !seen[index])?.index ?? (at + 1) % cards.length)
  const slices = cards.map(({ index }) => `${colorOf(index)['--c']} ${index * part}deg ${(index + 1) * part}deg`).join(', ')

  return (
    <div className="nf-split">
      <div className="nf-wheel-area">
        <div className="nf-wheel">
          <span className="nf-pointer" aria-hidden="true"></span>
          <div className="nf-disc" aria-hidden="true" style={{ transform: `rotate(${turn}deg)`, background: `conic-gradient(from ${-part / 2}deg, ${slices})` }}>
            {cards.map(({ index, picture }) => <span key={index} style={{ transform: `rotate(${index * part}deg)` }}><Picture of={picture} /></span>)}
          </div>
          <button type="button" className="nf-spin" disabled={spinning} onClick={spin}>SPIN</button>
        </div>
        <div className="nf-chips">
          {cards.map(({ index, title }) => <button type="button" key={index} disabled={spinning} aria-pressed={at === index && !spinning} onClick={() => stopAt(index)}>{seen[index] ? '✅ ' : ''}{title}</button>)}
        </div>
      </div>
      <Panel card={spinning ? null : cards[at]}>{spinning ? '🎡 Round and round it goes...' : '🎡 Press SPIN and see where the wheel stops.'}</Panel>
    </div>
  )
}
