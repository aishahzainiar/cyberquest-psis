import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { practiceError } from './lib/practice'
import { REWARDS_CHANGED } from './lib/rewards'
import { playSound } from './lib/sound'
import { useMaximize } from './lib/useMaximize'
import { MODES } from './simTools'
import { pictureUrl } from './noteArt'
import PracticeQuestion from './PracticeQuestion'
import './App.css'
import './Student.css'
import './FlipNotes.css'
import './Games.css'
import './Practice.css'

function Round({ topic, mode }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [queue, setQueue] = useState([]) // the questions of this round that are not solved yet
  const [total, setTotal] = useState(0)
  const [firstTry, setFirstTry] = useState(0)
  const [xp, setXp] = useState(0)
  const [seen, setSeen] = useState(0) // a new number for every question, also when it comes back
  const [round, setRound] = useState(0)
  const [maximized, setMaximized] = useMaximize()
  const gameRef = useRef(null)

  useEffect(() => {
    let mounted = true
    supabase.rpc('practice_round', { p_topic: Number(topic), p_level: mode.id }).then((result) => {
      if (!mounted) return
      const all = result.data?.questions ?? []
      const open = all.filter((question) => !question.solved)
      const next = open.length ? open : all // everything is solved: practise all of it again
      setData(result)
      setQueue(next)
      setTotal(next.length)
      setFirstTry(0)
      setXp(0)
    })
    return () => { mounted = false }
  }, [topic, mode.id, round])

  // The next question starts at the top, also on a small screen.
  useEffect(() => {
    if (seen === 0 || !gameRef.current) return
    gameRef.current.scrollTop = 0 // when maximized, the game itself scrolls
    if (gameRef.current.getBoundingClientRect().top < 0) gameRef.current.scrollIntoView({ block: 'start' })
  }, [seen])

  if (!data) return <p>Loading the questions...</p>
  if (data.error) return <div className="student-error" role="alert">{practiceError(data.error)}</div>
  if (total === 0) return <p>There are no questions here yet. <Link className="board-link" to="/student/quiz-games">Choose another level</Link></p>

  const [question] = queue
  const next = MODES[MODES.indexOf(mode) + 1]
  const stars = firstTry === total ? 3 : firstTry >= total * 0.6 ? 2 : 1

  function done(first, result) {
    if (first) setFirstTry(firstTry + 1)
    if (result.xp) {
      setXp(result.xp)
      window.dispatchEvent(new Event(REWARDS_CHANGED))
    }
    if (queue.length === 1) playSound('win')
    setQueue(queue.slice(1))
    setSeen(seen + 1)
  }

  function skip() {
    setQueue([...queue.slice(1), question])
    setSeen(seen + 1)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <Link className="student-back" to="/student/quiz-games">← Back to Quiz Games</Link>
          <h1>{data.data.title}</h1>
          <p>Chapter {topic} · {mode.icon} {mode.name}</p>
        </div>
      </header>

      <div className={`game practice ${maximized ? 'maximized' : ''}`} ref={gameRef}>
        <div className="game-top">
          <strong>{question ? `Question ${total - queue.length + 1} of ${total}` : 'Level completed'}</strong>
          <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>{maximized ? 'Minimize' : 'Maximize'}</button>
        </div>
        <div className="progress-track"><span style={{ width: `${((total - queue.length) / total) * 100}%` }}></span></div>

        {question && (
          <PracticeQuestion
            key={`${round}-${seen}`} question={question} number={seen} isLast={queue.length === 1}
            onSend={(answer) => supabase.rpc('answer_practice', { p_question: question.id, p_answer: answer })}
            onDone={done} onSkip={queue.length > 1 ? skip : null}
          />
        )}

        {!question && (
          <section className="game-screen" role="status">
            <img src={pictureUrl('🏆')} alt="" />
            <h2>{'⭐'.repeat(stars)}</h2>
            <p className="game-total">{firstTry} of {total} right on the first try</p>
            {xp > 0 && <p className="game-xp">⭐ {xp} XP earned!</p>}
            <p>{firstTry === total ? `Perfect, ${profile.username || 'Cyber Hero'}!` : 'Play again to get more right on the first try.'}</p>
            <div className="student-complete">
              {next && <Link className="primary-btn" to={`/student/quiz-games/${topic}/${next.id}`}>Next: {next.name} →</Link>}
              <button className="secondary-btn" onClick={() => { setData(null); setRound(round + 1) }}>Play Again</button>
              <Link className="secondary-btn" to="/student/quiz-games">More Quiz Games</Link>
            </div>
          </section>
        )}
      </div>
    </>
  )
}

export default function PracticePlay() {
  const { topicNumber, level } = useParams()
  const mode = MODES.find((item) => item.id === level)
  if (!mode || !/^\d+$/.test(topicNumber)) return <p>This level was not found.</p>
  return <Round key={`${topicNumber}-${level}`} topic={topicNumber} mode={mode} />
}
