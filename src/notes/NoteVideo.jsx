import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { t } from '../lang'
import { playSound } from '../lib/sound'
import { hush, speak, useVoice } from '../lib/speech'
import { SCENES } from '../scenes/list'
import '../Scenes.css'
import './NoteVideo.css'

function No3D({ step, onSettled }) {
  useEffect(() => onSettled(step), [step, onSettled])
  return <div className="sim3d-view"><p className="sim3d-failed">This device cannot show 3D. You can still read every step.</p></div>
}
const SceneView = lazy(() => import('../SceneView').catch(() => ({ default: No3D })))
const SOUNDS = { info: 'page', warn: 'warn', bad: 'alarm', ok: 'shield' }
// Seconds to read the words of a step, after everything has arrived.
const readingTime = ({ text }) => 1.6 + text.length * 0.043

// The 3D film of a note. It plays by itself, with a voice and the words below the picture.
// onEvent('play' or 'end') tells the hero.
export default function NoteVideo({ sceneId, onEvent }) {
  const info = SCENES.find(({ id }) => id === sceneId)
  const frame = useRef(null)
  const [near, setNear] = useState(false)
  const [scene, setScene] = useState(null)
  const [error, setError] = useState(false)
  const [at, setAt] = useState(0)
  const [round, setRound] = useState(0) // a new film from the start
  const [settled, setSettled] = useState(-1)
  const [spoken, setSpoken] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const voice = useVoice()
  const talks = Boolean(voice) && !quiet
  const steps = scene?.steps
  const step = steps?.[at]

  // The film is loaded when the student comes near it.
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setNear(true) }, { rootMargin: '300px' })
    watcher.observe(frame.current)
    return () => watcher.disconnect()
  }, [])
  useEffect(() => {
    if (!near) return undefined
    let mounted = true
    import('../scenes/load').then(({ loadScene }) => loadScene(sceneId))
      .then((result) => { if (mounted) setScene(result) })
      .catch(() => { if (mounted) setError(true) })
    return () => { mounted = false }
  }, [near, sceneId])

  // The voice of this step. It starts again after a pause.
  useEffect(() => {
    if (!playing || !step || !talks) return undefined
    speak(`${t(step.title)}. ${t(step.text)}`, () => setSpoken(at))
    return hush
  }, [playing, at, round, step, talks])

  // The next step comes when everything has arrived and the words are over.
  useEffect(() => {
    if (!playing || !step || settled !== at) return undefined
    const wait = !talks ? readingTime(step) : spoken === at ? 0.9 : readingTime(step) * 2.5 // some browsers never report the end
    const timer = setTimeout(() => {
      if (at < steps.length - 1) {
        playSound(SOUNDS[steps[at + 1].level])
        setAt(at + 1)
      } else {
        setPlaying(false)
        setEnded(true)
        onEvent?.('end')
      }
    }, wait * 1000)
    return () => clearTimeout(timer)
  }, [playing, at, settled, spoken, step, steps, talks, onEvent])

  function goTo(index) {
    setSpoken(-1)
    setEnded(false)
    setStarted(true)
    setPlaying(true)
    if (index !== at) setSettled(-1)
    setAt(index)
    setRound(round + 1)
  }
  function play() {
    if (ended) return goTo(0)
    if (!started) playSound('open')
    setStarted(true)
    setPlaying(!playing)
    if (!playing) onEvent?.('play')
    return undefined
  }
  function fill() {
    if (document.fullscreenElement === frame.current) document.exitFullscreen()
    else frame.current.requestFullscreen().catch(() => {})
  }

  return (
    <figure className="note-video" ref={frame} aria-label={`3D video: ${info.title}`}>
      <div className="nv-screen">
        {scene
          ? <Suspense fallback={<div className="sim3d-view"></div>}><SceneView scene={scene} step={at} onSettled={setSettled} film frozen={started && !playing && !ended} /></Suspense>
          : <div className="sim3d-view"></div>}
        <span className="nv-label">🎬 3D VIDEO</span>
        {started && !ended && step && <span className={`nv-level is-${step.level}`} aria-hidden="true"></span>}
        {!started && (
          <button type="button" className="nv-start" disabled={!scene} onClick={play}>
            <span aria-hidden="true">▶</span>
            <strong>{info.title}</strong>
            <small>{error ? 'Could not load the video. You can go on with the notes.' : info.tagline}</small>
          </button>
        )}
        {started && !playing && !ended && <button type="button" className="nv-resume" aria-label="Play" onClick={play}>▶</button>}
        {ended && (
          <div className="nv-end">
            <h3>🛡️ How to stay safe</h3>
            <ul>{scene.defend.map((tip) => <li key={tip}>{tip}</li>)}</ul>
            <button type="button" className="primary-btn" onClick={play}>↺ Watch Again</button>
          </div>
        )}
      </div>
      <figcaption className="nv-words">
        {step && started ? <><strong>{step.title}</strong><p>{step.text}</p></> : <p>Press play and see what really happens.</p>}
      </figcaption>
      <div className="nv-bar">
        <button type="button" disabled={!scene} aria-label={playing ? 'Pause' : ended ? 'Watch Again' : 'Play'} onClick={play}>{playing ? '⏸' : ended ? '↺' : '▶'}</button>
        <div className="nv-line">
          {(steps ?? []).map((one, i) => (
            <button type="button" key={one.title} aria-label={`Part ${i + 1} of ${steps.length}`} aria-current={started && i === at ? 'step' : undefined} onClick={() => goTo(i)}>
              <i className={ended || (started && i < at) ? 'is-seen' : started && i === at ? 'is-now' : ''}></i>
            </button>
          ))}
        </div>
        {steps && <span>{started ? at + 1 : 0} / {steps.length}</span>}
        {voice && <button type="button" aria-label="Voice" aria-pressed={!quiet} onClick={() => setQuiet(!quiet)}>{quiet ? '🔇' : '🔊'}</button>}
        {document.fullscreenEnabled && <button type="button" aria-label="Full Screen" onClick={fill}>⛶</button>}
      </div>
    </figure>
  )
}
