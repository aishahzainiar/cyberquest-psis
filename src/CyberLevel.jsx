import { useEffect, useRef, useState } from 'react'
import { boardOf, PLAY } from './gamePlay'
import { playSound } from './lib/sound'
import Stars from './Stars'
import './Games.css'
import './Arcade.css'

// One level of a Cyber Game. onSend(answer) returns { data, error } with the marked answer.
export default function CyberLevel({ game, level, number, isLast, onSend, onDone }) {
  const play = PLAY[boardOf(game)]
  const [value, setValue] = useState(play.empty)
  const [mistakes, setMistakes] = useState(0)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null) // the answer of the database
  const [error, setError] = useState('')
  const feedbackRef = useRef(null)
  const solved = Boolean(result?.is_correct)

  useEffect(() => {
    if (result) feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [result])

  function change(next) {
    setValue(next)
    setResult(null)
    setError('')
  }

  async function send() {
    setError('')
    setSending(true)
    const { data, error: sendError } = await onSend(play.answer(value))
    setSending(false)
    if (sendError) {
      setError(`Could not check the answer: ${sendError.message}`)
      return
    }
    setResult(data)
    playSound(data.is_correct ? 'right' : 'wrong', play.flight)
    if (!data.is_correct) setMistakes(mistakes + 1)
  }

  return (
    <>
      <play.Board
        level={level}
        number={number}
        look={game.look}
        value={value}
        onChange={change}
        result={result}
        solved={solved}
        disabled={sending || solved}
      />

      <div className="game-actions" ref={feedbackRef}>
        {error && <div className="game-feedback wrong" role="alert"><p>{error}</p></div>}
        {result && (
          <div className={`game-feedback ${solved ? 'right' : 'wrong'}`} role="status">
            {solved
              ? <><Stars count={Math.max(1, 3 - mistakes)} /><p><strong>Well done!</strong> {result.feedback}</p></>
              : <p><strong>{play.wrong(result).filter(Boolean).join(' ') || 'Not quite.'}</strong> {result.feedback}</p>}
          </div>
        )}
        {solved ? (
          <button className="primary-btn" autoFocus onClick={() => onDone(result.stars)}>{isLast ? 'Finish 🏆' : game.next}</button>
        ) : (
          <button className="primary-btn" disabled={sending || Boolean(result) || !play.ready(value, level)} onClick={send}>
            {sending ? 'Checking...' : play.button(value)}
          </button>
        )}
      </div>
    </>
  )
}
