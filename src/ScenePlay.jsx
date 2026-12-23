import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SceneView from './SceneView'
import { SCENES } from './scenes/list'
import { loadScene } from './scenes/load'
import { playSound } from './lib/sound'
import { subtopicOf, subtopicPath } from './syllabus'
import './App.css'
import './Student.css'
import './Scenes.css'

const LEVELS = { info: '👀 Look closely', warn: '⚠️ Warning', bad: '🚨 Danger', ok: '🛡️ Protected' }
const STEP_SOUNDS = { info: 'page', warn: 'warn', bad: 'alarm', ok: 'shield' }
// Time to read a step before Play goes on.
const readingTime = (step) => 2500 + step.text.length * 45

function Player({ scene }) {
  const { steps } = scene
  const [index, setIndex] = useState(0)
  const [settled, setSettled] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [big, setBig] = useState(false)
  const log = useRef(null)
  const heard = useRef(0) // the step that made the last sound
  const step = steps[index]
  const last = index === steps.length - 1
  const next = SCENES[SCENES.findIndex(({ id }) => id === scene.id) + 1]

  function go(to) {
    setSettled(-1)
    setIndex(to)
  }
  function choose(to) {
    setPlaying(false)
    if (to !== index) go(to)
  }

  useEffect(() => {
    if (!playing || settled !== index) return undefined
    const timer = setTimeout(() => {
      if (index === steps.length - 1) setPlaying(false)
      else { setSettled(-1); setIndex(index + 1) }
    }, readingTime(steps[index]))
    return () => clearTimeout(timer)
  }, [playing, settled, index, steps])

  useEffect(() => {
    const press = (event) => {
      if (event.target.closest?.('input, textarea, select')) return
      if (event.key === 'Escape') setBig(false)
      const to = index + ({ ArrowRight: 1, ArrowLeft: -1 }[event.key] ?? 0)
      if (to === index || !steps[to]) return
      setPlaying(false)
      setSettled(-1)
      setIndex(to)
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [index, steps])

  useEffect(() => {
    if (heard.current === index) return
    heard.current = index
    playSound(STEP_SOUNDS[steps[index].level])
  }, [index, steps])

  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [index, settled])

  function play() {
    if (last && !playing) go(0)
    setPlaying(!playing)
  }

  return (
    <div className={`sim3d ${big ? 'big' : ''}`}>
      <section className="sim3d-main" aria-label="3D simulation">
        <header>
          <h2>{scene.title}</h2>
          <span className="sim3d-3d" aria-hidden="true">3D</span>
          <button type="button" className="secondary-btn" onClick={() => setBig(!big)}>{big ? '🗗 Smaller' : '⛶ Full Screen'}</button>
        </header>
        <SceneView scene={scene} step={index} onSettled={setSettled} />
        <div className="sim3d-caption" aria-live="polite">
          <span className={`sim3d-level is-${step.level}`}>{LEVELS[step.level]}</span>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </div>
        <footer>
          <button type="button" className="secondary-btn" onClick={play}>{playing ? '⏸ Pause' : '▶ Play'}</button>
          <ol>
            {steps.map(({ title }, i) => (
              <li key={title}><button type="button" className={i === index ? 'is-now' : i < index ? 'is-seen' : ''} aria-current={i === index ? 'step' : undefined} aria-label={`Step ${i + 1}`} onClick={() => choose(i)}>{i + 1}</button></li>
            ))}
          </ol>
          <div className="sim3d-turn">
            <button type="button" className="secondary-btn" disabled={index === 0} onClick={() => choose(index - 1)}>← Back</button>
            {last
              ? <button type="button" className="primary-btn" onClick={() => choose(0)}>↺ Watch Again</button>
              : <button type="button" className="primary-btn" onClick={() => choose(index + 1)}>Next →</button>}
          </div>
        </footer>
        <p className="sim3d-hint">Drag the picture to look around.</p>
      </section>

      <aside className="sim3d-side">
        <section>
          <h2>💻 Event Log</h2>
          <ol className="sim3d-log" ref={log}>
            {steps.slice(0, settled === index ? index + 1 : index).map(({ log: line, level }, i) => <li key={line} className={`is-${level}`}><b>{i + 1}</b> <span>{line}</span></li>)}
            {settled !== index && <li className="is-wait" aria-hidden="true">▍</li>}
          </ol>
        </section>
        <section>
          <h2>🛡️ How to Stay Safe</h2>
          <ul>{scene.defend.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        </section>
        <nav aria-label="More simulations">
          <Link className="secondary-btn" to={subtopicPath(scene.subtopic)}>📖 Notes {scene.subtopic}</Link>
          {next && <Link className={last ? 'primary-btn' : 'secondary-btn'} to={next.path}>Next Simulation →</Link>}
        </nav>
      </aside>
    </div>
  )
}

function SceneLoader({ sceneId }) {
  const [scene, setScene] = useState(undefined)
  const [error, setError] = useState(false)

  useEffect(() => {
    let mounted = true
    loadScene(sceneId).then((result) => { if (mounted) setScene(result) }, () => { if (mounted) setError(true) })
    return () => { mounted = false }
  }, [sceneId])

  if (error) return <div className="student-error" role="alert">Could not load the simulation. Please refresh the page.</div>
  if (scene === undefined) return <p>Loading the simulation...</p>
  if (scene === null) return <p>This simulation was not found.</p>
  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">CHAPTER {scene.subtopic[0]} · {subtopicOf(scene.subtopic).name.toUpperCase()}</span>
          <h1>{scene.title}</h1>
          <p>{scene.tagline}</p>
        </div>
      </header>
      <Player scene={scene} />
    </>
  )
}

export default function ScenePlay() {
  const { sceneId } = useParams()
  return (
    <>
      <Link className="student-back" to="/student/scenes">← Back to 3D Simulations</Link>
      <SceneLoader key={sceneId} sceneId={sceneId} />
    </>
  )
}
