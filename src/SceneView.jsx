import { useEffect, useRef, useState } from 'react'
import { sceneAt } from './scenes/sceneState'
import { createStage } from './scenes/stage'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The 3D world with its names and speech bubbles. onSettled(step) is called when everything has arrived.
// film and frozen: for a video that plays by itself and can pause.
export default function SceneView({ scene, step, onSettled, film = false, frozen = false }) {
  const host = useRef(null)
  const stage = useRef(null)
  const tags = useRef({})
  const bubbles = useRef({})
  const report = useRef(onSettled)
  const [settled, setSettled] = useState(-1)
  const [failed, setFailed] = useState(false)

  useEffect(() => { report.current = onSettled }, [onSettled])
  useEffect(() => { if (failed) report.current(step) }, [failed, step]) // without 3D the words go on

  useEffect(() => {
    const box = host.current
    // Labels stay inside the picture, and names do not cover each other.
    const place = (spots) => {
      const { clientWidth: width, clientHeight: height } = box
      const inside = (x, half) => Math.max(half, Math.min(width - half, x))
      const placed = []
      for (const { id, x, y } of [...spots].sort((a, b) => a.y - b.y)) {
        const tag = tags.current[id]
        if (!tag || tag.hidden) continue
        const half = tag.offsetWidth / 2 + 4
        const left = inside(x, half)
        let top = y
        for (const other of placed) {
          if (Math.abs(other.left - left) < other.half + half - 6 && top < other.bottom && top + tag.offsetHeight > other.top) top = other.bottom + 2
        }
        top = Math.min(height - tag.offsetHeight - 4, top)
        placed.push({ left, half, top, bottom: top + tag.offsetHeight })
        tag.style.transform = `translate(${left}px, ${top}px) translate(-50%, 0)`
      }
      for (const { id, x, top } of spots) {
        const bubble = bubbles.current[id]
        if (bubble) bubble.style.transform = `translate(${inside(x, bubble.offsetWidth / 2 + 6)}px, ${Math.max(bubble.offsetHeight + 6, top)}px) translate(-50%, -100%)`
      }
    }
    try {
      stage.current = createStage(box, scene, {
        calm: calm(),
        film,
        place,
        onSettled(index) {
          setSettled(index)
          report.current(index)
        },
      })
    } catch (error) {
      console.error('3D is not available:', error.message)
      queueMicrotask(() => setFailed(true))
    }
    return () => { stage.current?.dispose(); stage.current = null }
  }, [scene, film])

  useEffect(() => { stage.current?.freeze(frozen) }, [frozen, scene])

  const shownStep = useRef(0)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    setSettled(-1)
    if (stage.current) stage.current.go(step)
    else report.current(step)
  }, [step])

  const { nodes, says } = sceneAt(scene, step, settled === step)

  return (
    <div className="sim3d-view" ref={host}>
      {failed && <p className="sim3d-failed">This device cannot show 3D. You can still read every step.</p>}
      {!failed && Object.entries(nodes).map(([id, { name, shown, state }]) => (
        <span key={id} ref={(element) => { tags.current[id] = element }} className={`sim3d-tag is-${state}`} hidden={!shown}>{name}</span>
      ))}
      {!failed && Object.entries(says).map(([id, words]) => (
        <span key={step + id} ref={(element) => { bubbles.current[id] = element }} className="sim3d-bubble">{words}</span>
      ))}
    </div>
  )
}
