import { useEffect, useRef, useState } from 'react'
import { Panel, Picture } from './parts'

export default function Board({ cards, seen, onSee }) {
  const [at, setAt] = useState(-1)
  const cork = useRef(null)
  const string = useRef(null)

  // The red string goes from pin to pin, wherever the photos are on this screen.
  useEffect(() => {
    const draw = () => {
      const points = [...cork.current.querySelectorAll('button')].map((photo) => `${photo.offsetLeft + photo.offsetWidth / 2},${photo.offsetTop + 6}`)
      string.current.setAttribute('points', points.join(' '))
    }
    const watcher = new ResizeObserver(draw)
    watcher.observe(cork.current)
    return () => watcher.disconnect()
  }, [cards.length])

  return (
    <div className="nf-board">
      <div className="nf-cork" ref={cork}>
        {cards.map(({ index, title, picture }) => (
          <button type="button" key={index} className={at === index ? 'now' : ''} aria-pressed={at === index} onClick={() => { setAt(index); onSee(index) }}>
            <span className="nf-photo"><Picture of={picture} /></span>
            <strong>{title}</strong>
            {seen[index] && <em>Solved</em>}
          </button>
        ))}
        <svg aria-hidden="true"><polyline ref={string} /></svg>
      </div>
      <Panel card={cards[at]}>🔍 The case file is empty. Tap a photo to investigate.</Panel>
    </div>
  )
}
