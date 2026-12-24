import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { playSound } from './lib/sound'
import { DEMOS } from './showcase/list'
import './Showcase.css'

const START = { hits: [], miss: null, clicks: 0 }

// A small 3D example of one activity. After a few clicks it asks the visitor to do the real one.
function Demo({ demo }) {
  const { things, order, traps, tasks } = demo
  const canvas = useRef(null)
  const live = useRef(null)
  const spots = useRef({})
  const again = useRef(null)
  const [state, setState] = useState(START)
  const [failed, setFailed] = useState(false)
  const [ended, setEnded] = useState(false)
  const { hits, miss } = state
  const done = hits.length === tasks.length - 1

  // The 3D library is big, so it is loaded when the visitor comes near.
  useEffect(() => {
    let over = false
    const place = (list) => {
      for (const { id, x, y, size } of list) {
        const button = spots.current[id]
        if (!button) continue
        const wide = Math.max(44, size)
        button.style.width = button.style.height = `${wide}px`
        button.style.visibility = 'visible'
        button.style.transform = `translate(${x - wide / 2}px, ${y - wide / 2}px)`
      }
    }
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watcher.disconnect()
      import('./showcase/show').then(({ createShow }) => {
        if (over) return
        live.current = createShow(canvas.current, demo.id, { calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches, place })
      }).catch((error) => {
        console.error('3D is not available:', error.message)
        if (!over) setFailed(true)
      })
    }, { rootMargin: '400px' })
    watcher.observe(canvas.current)
    return () => {
      over = true
      watcher.disconnect()
      live.current?.dispose()
      live.current = null
    }
  }, [demo])

  useEffect(() => { live.current?.update(state) }, [state])

  // The visitor sees the ending first, then the question.
  useEffect(() => {
    if (!done) return undefined
    const timer = setTimeout(() => setEnded(true), 1300)
    return () => clearTimeout(timer)
  }, [done])
  useEffect(() => { if (ended) again.current?.focus({ preventScroll: true }) }, [ended])

  const canClick = (id) => !done && (traps || (!hits.includes(id) && (!order || order[hits.length] === id)))

  function click(id) {
    if (!canClick(id)) return
    const good = !order || order[hits.length] === id
    playSound(!good ? 'wrong' : hits.length + 2 === tasks.length ? 'win' : 'right')
    setState({ hits: good ? [...hits, id] : hits, miss: good ? null : id, clicks: state.clicks + 1 })
  }

  function restart() {
    setState(START)
    setEnded(false)
  }

  function look(event) {
    const box = event.currentTarget.getBoundingClientRect()
    live.current?.look(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1)
  }

  const asks = failed || ended
  return (
    <section className={`show-card show-${demo.id}`} id={demo.id} aria-label={demo.eyebrow}>
      <div className="show-picture" onPointerMove={look} onPointerLeave={() => live.current?.look(0, 0)}>
        <canvas ref={canvas} aria-hidden="true" />
        <span className="show-kind">{demo.icon} {demo.eyebrow}</span>
        {!asks && things.map(([id, name, found, spoken = name]) => (
          <button
            type="button" key={id} ref={(element) => { spots.current[id] = element }}
            className={`show-spot ${canClick(id) ? 'is-on' : ''} ${miss === id ? 'is-miss' : ''}`}
            aria-label={spoken} aria-disabled={!canClick(id)} tabIndex={canClick(id) ? 0 : -1} onClick={() => click(id)}
          >
            {!demo.hideNames && <span>{found && hits.includes(id) ? found : name}</span>}
          </button>
        ))}
        {asks && (
          <div className="show-more">
            <span aria-hidden="true">{demo.icon}</span>
            <h3>{demo.more}</h3>
            <div>
              <Link className="primary-btn" to={demo.path} ref={again}>{demo.action} →</Link>
              {!failed && <button type="button" className="secondary-btn" onClick={restart}>↺ Try Again</button>}
            </div>
          </div>
        )}
      </div>
      <div className="show-task">
        <p aria-live="polite">{failed ? 'This device cannot show 3D.' : miss ? 'Not that one. Try again!' : tasks[hits.length]}</p>
        <span className="show-dots" role="img" aria-label={`${hits.length} of ${tasks.length - 1}`}>{tasks.slice(1).map((task, i) => <i key={task} className={i < hits.length ? 'on' : ''}></i>)}</span>
      </div>
      <div className="show-text">
        <h2>{demo.title[0]} <span>{demo.title[1]}</span></h2>
        <p>{demo.about}</p>
        <Link to={demo.path}>{demo.action} →</Link>
      </div>
    </section>
  )
}

export default function Showcase() {
  return <div className="showcase">{DEMOS.map((demo) => <Demo key={demo.id} demo={demo} />)}</div>
}
