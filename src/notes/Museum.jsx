import { useEffect, useRef, useState } from 'react'
import { Panel } from './parts'
import { isCalm } from './formats'

export default function Museum({ cards, onSee }) {
  const [at, setAt] = useState(-1)
  const [failed, setFailed] = useState(false)
  const host = useRef(null)
  const museum = useRef(null)
  const choose = useRef(null)
  const names = cards.map(({ title }) => title).join('|')

  function show(index) {
    setAt(index)
    onSee(index)
    museum.current?.turnTo(index)
  }
  useEffect(() => { choose.current = show })

  useEffect(() => {
    let mounted = true
    // The 3D library is large, so it loads only when it is needed.
    import('./museum3d').then(({ createMuseum }) => {
      if (mounted) museum.current = createMuseum(host.current, names.split('|'), { calm: isCalm(), onPick: (index) => choose.current(index) })
    }).catch(() => { if (mounted) setFailed(true) })
    return () => { mounted = false; museum.current?.dispose(); museum.current = null }
  }, [names])

  return (
    <div className="nf-split nf-museum">
      <div>
        <div className="nf-museum-view" ref={host}>
          {failed && <p className="nf-empty">This device cannot show 3D. You can still read every card.</p>}
          {!failed && at >= 0 && <strong className="nf-museum-name" key={at}>{cards[at].title}</strong>}
        </div>
        <div className="nf-steps">
          <button type="button" className="secondary-btn" aria-label="Turn left" onClick={() => show(at < 1 ? cards.length - 1 : at - 1)}>◀</button>
          <span>{at + 1} / {cards.length}</span>
          <button type="button" className="secondary-btn" aria-label="Turn right" onClick={() => show((at + 1) % cards.length)}>▶</button>
        </div>
      </div>
      <Panel card={cards[at]}>🪐 Press ▶ or tap a model to begin.</Panel>
    </div>
  )
}
