import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../Scenes.css'

function No3D() {
  return <div className="sim3d-view"><p className="sim3d-failed">This device cannot show 3D. You can still read every step.</p></div>
}
const SceneView = lazy(() => import('../SceneView').catch(() => ({ default: No3D })))
const nothing = () => {}

// A 3D simulation between the notes. The full page of the simulation has its log and safety tips.
export default function NoteSim({ sceneId }) {
  const [scene, setScene] = useState(null)
  const [error, setError] = useState(false)
  const [at, setAt] = useState(0)

  useEffect(() => {
    let mounted = true
    import('../scenes/load').then(({ loadScene }) => loadScene(sceneId))
      .then((result) => { if (mounted) setScene(result) })
      .catch(() => { if (mounted) setError(true) })
    return () => { mounted = false }
  }, [sceneId])

  const step = scene?.steps[at]
  return (
    <section className="note-slide nf-sim">
      <span className="nf-badge">🎬 Live 3D Simulation</span>
      <h2 tabIndex={-1}>{scene?.title ?? 'See it happen'}</h2>
      {error && <p>Could not load the simulation. You can go on with the notes.</p>}
      {!scene && !error && <p>Loading the simulation...</p>}
      {scene && (
        <div className="sim3d-main">
          <Suspense fallback={<div className="sim3d-view"></div>}><SceneView scene={scene} step={at} onSettled={nothing} /></Suspense>
          <div className="sim3d-caption" aria-live="polite"><h3>{step.title}</h3><p>{step.text}</p></div>
          <footer>
            <span className="nf-sim-count">{at + 1} / {scene.steps.length}</span>
            <Link className="nf-sim-link" to={scene.path}>🛡️ How to stay safe</Link>
            <div className="sim3d-turn">
              <button type="button" className="secondary-btn" disabled={at === 0} onClick={() => setAt(at - 1)}>↩ Step back</button>
              {at < scene.steps.length - 1
                ? <button type="button" className="primary-btn" onClick={() => setAt(at + 1)}>What happens next? 👀</button>
                : <button type="button" className="primary-btn" onClick={() => setAt(0)}>↺ Watch Again</button>}
            </div>
          </footer>
        </div>
      )}
    </section>
  )
}
