import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { pictureUrl } from './noteArt'
import { useMaximize } from './lib/useMaximize'
import { LEVEL_COUNT, makeGame, traceBeam } from './lib/beam'
import { HACKER_ADVICE, MESSAGES, PEOPLE } from './summitMessages'
import SummitBoard from './SummitBoard'
import './Student.css'
import './FlipNotes.css'
import './SignalSummit.css'

const SEND_TIME = 1100 // matches the parcel animation in SignalSummit.css
const MAX_STARS = LEVEL_COUNT * 3

// The climb up the mountain: one camp for each level, then the top.
const CAMPS = [[18, 92], [48, 80], [74, 84], [100, 66], [126, 70], [150, 50], [174, 54], [196, 32], [222, 13]]

function Climb({ level }) {
  const [byteX, byteY] = CAMPS[level]
  return (
    <svg className="summit-climb" viewBox="0 -14 250 120" role="img" aria-label={`Climbed ${level} of ${LEVEL_COUNT} levels`}>
      <path d="M0 106 L60 58 L88 72 L150 26 L176 40 L226 6 L250 40 V106 Z" fill="#3d2f7d" />
      <path d="M226 6 L200 24 L214 30 L224 24 L236 32 L241 27 Z" fill="#f3efff" />
      <polyline points={CAMPS.map((camp) => camp.join()).join(' ')} fill="none" stroke="#b9aedb" strokeWidth="2.5" strokeDasharray="3 5" />
      {CAMPS.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="5" fill={i < level ? '#45e6a8' : i === LEVEL_COUNT ? '#ffd166' : '#0c0920'} stroke="#f3efff" strokeWidth="1.5" />)}
      <image href={pictureUrl('🤖')} width="32" height="32" x="-16" y="-27" style={{ transform: `translate(${byteX}px, ${byteY}px)` }} />
    </svg>
  )
}

function Stars({ count }) {
  return <span className="summit-stars" role="img" aria-label={`${count} of 3 stars`}>{'★'.repeat(count)}<i>{'★'.repeat(3 - count)}</i></span>
}

function readBest(key) {
  try { return Number(localStorage.getItem(key)) || 0 } catch { return 0 }
}

export default function SignalSummit() {
  const { profile } = useOutletContext()
  const bestKey = `cyberquest-summit-${profile.id}`
  const [levels, setLevels] = useState(null) // null: the start screen
  const [index, setIndex] = useState(0)
  const [total, setTotal] = useState(0)
  const [best, setBest] = useState(() => readBest(bestKey))
  const [maximized, setMaximized] = useMaximize()
  const finished = levels && index === LEVEL_COUNT

  function start() {
    setLevels(makeGame(MESSAGES))
    setIndex(0)
    setTotal(0)
  }

  function finishLevel(stars) {
    const sum = total + stars
    setTotal(sum)
    setIndex(index + 1)
    if (index + 1 === LEVEL_COUNT && sum > best) {
      setBest(sum)
      try { localStorage.setItem(bestKey, sum) } catch { /* the score still shows on this page */ }
    }
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">CYBER GAME</span>
          <h1>Signal Summit 🏔️</h1>
          <p>Think before you share. Send every message to the right people!</p>
        </div>
      </header>

      <div className={`summit ${maximized ? 'maximized' : ''}`}>
        <div className="summit-top">
          <strong>{levels && !finished ? `Level ${index + 1} of ${LEVEL_COUNT}` : 'Signal Summit'}</strong>
          <span>{levels ? `⭐ ${total}` : ''}{best > 0 && ` 🏆 Best ${best} of ${MAX_STARS}`}</span>
          <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>
            {maximized ? 'Minimize' : 'Maximize'}
          </button>
        </div>

        {!levels && (
          <section className="summit-screen">
            <img src={pictureUrl('🏔️')} alt="" />
            <h2>Help BYTE reach the top!</h2>
            <ol>
              <li><strong>Read the message.</strong> Decide who should receive it.</li>
              <li><strong>Turn the mirrors.</strong> Bounce the light to that person.</li>
              <li><strong>Send it.</strong> A wrong choice costs a star. Watch out for the hacker!</li>
            </ol>
            <button className="primary-btn" onClick={start}>Start Climbing 🚀</button>
          </section>
        )}

        {levels && !finished && <Level key={`${index}-${levels[index].message.text}`} level={levels[index]} number={index} onDone={finishLevel} />}

        {finished && (
          <section className="summit-screen" role="status">
            <img src={pictureUrl('🏆')} alt="" />
            <h2>You reached the summit!</h2>
            <p className="summit-total">⭐ {total} of {MAX_STARS} stars</p>
            <p>{total === MAX_STARS
              ? 'Perfect! You always think before you share.'
              : 'Remember: before you share, ask yourself who really needs to see it.'}</p>
            <div className="student-complete">
              <button className="primary-btn" onClick={start}>Play Again</button>
              <Link className="secondary-btn" to="/student">My Dashboard</Link>
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function Level({ level, number, onDone }) {
  const { message } = level
  const [mirrors, setMirrors] = useState(level.mirrors)
  const [mistakes, setMistakes] = useState(0)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null) // id of the person who received the message
  const feedbackRef = useRef(null)
  const beam = traceBeam({ ...level, mirrors })
  const solved = result === message.answer
  const stars = Math.max(1, 3 - mistakes)

  useEffect(() => {
    if (!sending) return
    const timer = setTimeout(() => {
      setSending(false)
      setResult(beam.hit)
      if (beam.hit !== message.answer) setMistakes((count) => count + 1)
    }, SEND_TIME)
    return () => clearTimeout(timer)
  }, [sending, beam.hit, message.answer])

  useEffect(() => {
    if (result) feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [result])

  function turnMirror(index) {
    setResult(null)
    setMirrors(mirrors.map((mirror, i) => (i === index ? { ...mirror, slash: !mirror.slash } : mirror)))
  }

  return (
    <>
      <div className="summit-brief">
        <div className="summit-message">
          <img src={pictureUrl(message.picture)} alt="" />
          <div>
            <small>WHO SHOULD GET THIS?</small>
            <p>{message.text}</p>
          </div>
        </div>
        <Climb level={number + (solved ? 1 : 0)} />
      </div>

      <SummitBoard level={level} mirrors={mirrors} beam={beam} sending={sending} disabled={sending || solved} onTurn={turnMirror} />

      <div className="summit-actions" ref={feedbackRef}>
        {result && (
          <div className={`summit-feedback ${solved ? 'right' : 'wrong'}`} role="status">
            {solved
              ? <><Stars count={stars} /><p><strong>Great choice!</strong> {message.why}</p></>
              : <p><strong>Not the right one.</strong> {result === 'hacker' ? HACKER_ADVICE : message.careful}</p>}
          </div>
        )}
        {solved ? (
          <button className="primary-btn" autoFocus onClick={() => onDone(stars)}>
            {number + 1 === LEVEL_COUNT ? 'Reach the Summit 🏆' : 'Climb Higher →'}
          </button>
        ) : (
          <>
            <span aria-live="polite">
              {beam.hit ? `The light reaches: ${PEOPLE[beam.hit].name}` : 'Tap the mirrors to guide the light.'}
            </span>
            <button className="primary-btn" disabled={!beam.hit || sending || Boolean(result)} onClick={() => setSending(true)}>
              {sending ? 'Sending...' : beam.hit ? `Send to ${PEOPLE[beam.hit].name}` : 'Send'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
