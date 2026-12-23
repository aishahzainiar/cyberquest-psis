import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { startEngine } from './arena/engines'
import { openCamera, watchPhone } from './arena/camera'
import './Arena.css'

const clamp = (x, half, width) => Math.max(half, Math.min(width - half, x))

// The 3D picture of a game, with its labels as real buttons on top of it.
//   labels    [{ id, text, className, pressed, onClick }]; without onClick it is only a name
//   state     what the engine shows (see src/arena)
//   canTurn   the player can look around, and use AR
//   children  gets { locked, failed }, and is shown over the picture
export default function ArenaStage({ engine, options, level, state, labels, disabled, canTurn, onEvent, onTap, children }) {
  const host = useRef(null)
  const live = useRef(null)
  const tags = useRef({})
  const radar = useRef(null)
  const video = useRef(null)
  const camera = useRef(null)
  const [failed, setFailed] = useState(false)
  const [locked, setLocked] = useState(null)
  const [ar, setAr] = useState(false)
  const [arNote, setArNote] = useState('')
  const wanted = JSON.stringify(state)

  const heard = useEffectEvent((name, value) => {
    if (name === 'aim') setLocked(value)
    else if (name === 'heading') { if (radar.current) radar.current.style.transform = `rotate(${-value}rad)` }
    else onEvent?.(name, value)
  })
  const tapped = useEffectEvent((id) => { if (!disabled) onTap?.(id) })
  const latest = useEffectEvent(() => JSON.parse(wanted))

  useEffect(() => {
    let over = false
    const box = host.current
    // Labels stay inside the picture and do not cover each other.
    function place(spots) {
      const placed = []
      for (const { id, x, y, seen, off, below } of spots.sort((a, b) => a.y - b.y)) {
        const tag = tags.current[id]
        if (!tag) continue
        const away = !seen || off
        tag.classList.toggle('is-away', Boolean(away))
        if (away) continue
        const half = tag.offsetWidth / 2 + 3
        const high = tag.offsetHeight
        const left = clamp(x, half, box.clientWidth)
        let top = below ? y : y - high
        for (const other of placed) if (Math.abs(other.left - left) < other.half + half - 4 && top < other.bottom && top + high > other.top) top = other.bottom + 3
        top = Math.max(4, Math.min(box.clientHeight - high - 4, top))
        placed.push({ left, half, top, bottom: top + high })
        tag.style.transform = `translate(${left}px, ${top}px) translate(-50%, 0)`
      }
    }
    startEngine(engine, box, level, { options, place, onEvent: (...event) => heard(...event), onTap: (id) => tapped(id) })
      .then((game) => {
        if (over || !game) { game?.dispose(); return }
        live.current = game
        game.update(latest())
      })
      .catch((error) => {
        console.error('3D is not available:', error.message)
        if (!over) setFailed(true)
      })
    return () => {
      over = true
      live.current?.dispose()
      live.current = null
      camera.current?.close()
      camera.current = null
    }
  }, [engine, options, level])

  useEffect(() => { live.current?.update(JSON.parse(wanted)) }, [wanted])

  useEffect(() => {
    live.current?.command('ar', ar)
    return ar ? watchPhone((turn) => live.current?.command('phone', turn)) : undefined
  }, [ar])

  async function switchAr() {
    setArNote('')
    if (ar) {
      camera.current?.close()
      camera.current = null
      setAr(false)
      return
    }
    const opened = await openCamera(video.current)
    if (opened.error) { setArNote(opened.error); return }
    if (!live.current) { opened.close(); return } // the level is over already
    camera.current = opened
    setAr(true)
  }

  return (
    <>
      <div className={`arena ${ar ? 'is-ar' : ''} ${failed ? 'is-flat' : ''}`} ref={host}>
        {canTurn && <video ref={video} playsInline muted hidden={!ar} aria-hidden="true" />}
        {failed && <p className="arena-failed">This device cannot show 3D. You can still play with the buttons.</p>}
        <div className="arena-tags">
          {labels.map(({ id, text, className = '', pressed, onClick }) => {
            const shared = { ref: (element) => { tags.current[id] = element }, className: `arena-tag ${className} ${locked === id ? 'is-locked' : ''}` }
            return onClick
              ? <button type="button" key={id} {...shared} aria-pressed={pressed} disabled={disabled} onFocus={(event) => { if (event.target.classList.contains('is-away')) live.current?.command('look', id) }} onClick={onClick}>{text}</button>
              : <span key={id} {...shared}>{text}</span>
          })}
        </div>
        {canTurn && !failed && (
          <>
            <i className="arena-cross" aria-hidden="true"></i>
            <div className="arena-radar" aria-hidden="true">
              <div ref={radar}>
                {labels.map(({ id, className = '' }, i) => <i key={id} className={className} style={{ transform: `rotate(${(i - (labels.length - 1) / 2) * 42}deg) translateY(-22px)` }}></i>)}
              </div>
            </div>
            <button type="button" className="arena-turn is-left" aria-label="Look left" onClick={() => live.current?.command('turn', -1)}>◀</button>
            <button type="button" className="arena-turn is-right" aria-label="Look right" onClick={() => live.current?.command('turn', 1)}>▶</button>
            <button type="button" className="arena-ar" aria-pressed={ar} onClick={switchAr}>{ar ? 'Stop AR' : '📷 AR mode'}</button>
          </>
        )}
        {children?.({ locked, failed })}
      </div>
      {canTurn && !failed && (
        <p className="arena-hint" role={arNote ? 'alert' : undefined}>
          {arNote || (ar ? 'Turn around with your phone! The camera picture stays on this device.' : 'Drag to look around. On a phone, AR mode puts the game in your room.')}
        </p>
      )}
    </>
  )
}
