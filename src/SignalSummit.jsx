import { useEffect, useRef, useState } from 'react'
import { pictureUrl } from './noteArt'
import { supabase } from './lib/supabase'
import { LEVEL_COUNT, makeLevels, traceBeam } from './lib/beam'
import { PEOPLE } from './summitPeople'
import { SUMMIT } from './games'
import GameShell from './GameShell'
import Stars from './Stars'
import SummitBoard from './SummitBoard'
import './SignalSummit.css'

const SEND_TIME = 1100 // matches the parcel animation in SignalSummit.css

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

async function startGame() {
  const { data, error } = await supabase.rpc('start_summit_game')
  return error ? { error } : { id: data.game_id, levels: makeLevels(data.messages) }
}

export default function SignalSummit() {
  return <GameShell game={SUMMIT} onStart={startGame} Level={SummitLevel} />
}

function SummitLevel({ playId, level, number, isLast, onDone }) {
  const { message } = level
  const [mirrors, setMirrors] = useState(level.mirrors)
  const [mistakes, setMistakes] = useState(0)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null) // the answer of the database
  const [error, setError] = useState('')
  const feedbackRef = useRef(null)
  const beam = traceBeam({ ...level, mirrors })
  const solved = Boolean(result?.is_correct)

  async function send() {
    setError('')
    setSending(true)
    const [{ data, error: sendError }] = await Promise.all([
      supabase.rpc('send_summit_message', { p_game_id: playId, p_level: number + 1, p_person: beam.hit }),
      new Promise((resolve) => setTimeout(resolve, SEND_TIME)),
    ])
    setSending(false)
    if (sendError) {
      setError(`Could not send the message: ${sendError.message}`)
      return
    }
    setResult(data)
    if (!data.is_correct) setMistakes(mistakes + 1)
  }

  useEffect(() => {
    if (result) feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [result])

  function turnMirror(index) {
    setResult(null)
    setError('')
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

      <div className="game-actions" ref={feedbackRef}>
        {error && <div className="game-feedback wrong" role="alert"><p>{error}</p></div>}
        {result && (
          <div className={`game-feedback ${solved ? 'right' : 'wrong'}`} role="status">
            {solved
              ? <><Stars count={Math.max(1, 3 - mistakes)} /><p><strong>Great choice!</strong> {result.feedback}</p></>
              : <p><strong>Not the right one.</strong> {result.feedback}</p>}
          </div>
        )}
        {solved ? (
          <button className="primary-btn" autoFocus onClick={() => onDone(result.stars)}>
            {isLast ? 'Reach the Summit 🏆' : 'Climb Higher →'}
          </button>
        ) : (
          <>
            <span aria-live="polite">
              {beam.hit ? `The light reaches: ${PEOPLE[beam.hit].name}` : 'Tap the mirrors to guide the light.'}
            </span>
            <button className="primary-btn" disabled={!beam.hit || sending || Boolean(result)} onClick={send}>
              {sending ? 'Sending...' : beam.hit ? `Send to ${PEOPLE[beam.hit].name}` : 'Send'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
