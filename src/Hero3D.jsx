import { useEffect, useRef, useState } from 'react'
import { pictureUrl } from './noteArt'
import { topicCard } from './topicCards'
import './Hero3D.css'

// The hero of a chapter in 3D. mood: { name, at }, with a new at for every new movement (see heroes/build.js).
// The flat picture is there until the 3D is loaded, and stays on a device without 3D.
export default function Hero3D({ number, mood, view = 'full', className = '' }) {
  const canvas = useRef(null)
  const live = useRef(null)
  const latest = useRef(mood)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let over = false
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    import('./heroes/live').then(({ createHero }) => {
      if (over) return
      live.current = createHero(canvas.current, number, view, { calm, onReady: () => { if (!over) setReady(true) } })
      if (latest.current) live.current.act(latest.current.name)
    }).catch((error) => console.error('3D is not available:', error.message))
    return () => {
      over = true
      live.current?.dispose()
      live.current = null
    }
  }, [number, view])

  useEffect(() => {
    latest.current = mood
    if (mood) live.current?.act(mood.name)
  }, [mood])

  return (
    <span className={`hero-3d ${ready ? 'is-ready' : ''} ${className}`} aria-hidden="true">
      <canvas ref={canvas} />
      <img src={pictureUrl(topicCard(number).hero.picture)} alt="" />
    </span>
  )
}
