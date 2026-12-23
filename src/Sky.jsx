import { useEffect, useRef } from 'react'
import { startSky, useSky } from './lib/sky'
import './Sky.css'

// The moving background behind every page. When it is off, index.css shows stars that stand still.
export default function Sky() {
  const on = useSky()
  const canvas = useRef(null)

  useEffect(() => {
    if (!on) return undefined
    document.documentElement.classList.add('sky-on')
    const stop = startSky(canvas.current)
    return () => {
      stop()
      document.documentElement.classList.remove('sky-on')
    }
  }, [on])

  if (!on) return null
  return (
    <div className="sky" aria-hidden="true">
      <i className="sky-cloud"></i>
      <i className="sky-cloud"></i>
      <i className="sky-cloud"></i>
      <canvas ref={canvas}></canvas>
    </div>
  )
}
