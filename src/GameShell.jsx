import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { pictureUrl } from './noteArt'
import { useMaximize } from './lib/useMaximize'
import { fetchBestStars } from './lib/gameScores'
import { playSound } from './lib/sound'
import RewardNotice from './RewardNotice'
import './Student.css'
import './FlipNotes.css'
import './Games.css'

// The frame of every game: start screen, levels, stars and end screen.
// onStart returns { id, levels } or { error }. Level is the component that plays one level.
export default function GameShell({ game, onStart, Level }) {
  const { profile } = useOutletContext()
  const [play, setPlay] = useState(null) // null: the start screen
  const [index, setIndex] = useState(0)
  const [total, setTotal] = useState(0)
  const [best, setBest] = useState(0)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [maximized, setMaximized] = useMaximize()
  const maxStars = game.levels * 3
  const finished = play && index === play.levels.length

  useEffect(() => {
    let mounted = true
    fetchBestStars(profile.id).then((stars) => { if (mounted) setBest(stars[game.id] ?? 0) })
    return () => { mounted = false }
  }, [profile.id, game.id])

  async function start() {
    setError('')
    setStarting(true)
    const result = await onStart()
    setStarting(false)
    if (result.error) {
      setError(result.error.code === 'PGRST202'
        ? 'The game is not ready yet. Please tell your lecturer.'
        : `Could not start the game: ${result.error.message}`)
      return
    }
    playSound('start')
    setPlay(result)
    setIndex(0)
    setTotal(0)
  }

  // stars is the total of this game, counted by the database.
  function finishLevel(stars) {
    setTotal(stars)
    setIndex(index + 1)
    if (index + 1 === play.levels.length) {
      setBest(Math.max(best, stars))
      playSound('win')
    }
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <Link className="student-back" to="/student/games">← Back to Cyber Games</Link>
          <h1>{game.title}</h1>
          <p>{game.tagline}</p>
        </div>
      </header>

      <div className={`game scene-${game.board ?? game.id} ${maximized ? 'maximized' : ''}`}>
        <div className="game-top">
          <strong>{play && !finished ? `Level ${index + 1} of ${play.levels.length}` : game.title}</strong>
          <span>{play ? `⭐ ${total}` : ''}{best > 0 && ` 🏆 Best ${best} of ${maxStars}`}</span>
          <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>
            {maximized ? 'Minimize' : 'Maximize'}
          </button>
        </div>

        {error && <div className="student-error" role="alert">{error}</div>}

        {!play && (
          <section className="game-screen">
            <img src={pictureUrl(game.picture)} alt="" />
            <h2>{game.heading}</h2>
            <ol>
              {game.steps.map(([title, text]) => <li key={title}><strong>{title}</strong> {text}</li>)}
            </ol>
            <p className="game-xp">Earn 2 XP for every star of your best game!</p>
            <button className="primary-btn" disabled={starting} onClick={start}>{starting ? 'Starting...' : 'Start Playing 🚀'}</button>
          </section>
        )}

        {play && !finished && (
          <Level
            key={`${play.id}-${index}`}
            game={game}
            playId={play.id}
            level={play.levels[index]}
            number={index}
            isLast={index + 1 === play.levels.length}
            onDone={finishLevel}
          />
        )}

        {finished && (
          <section className="game-screen" role="status">
            <img src={pictureUrl('🏆')} alt="" />
            <h2>{game.endHeading}</h2>
            <p className="game-total">⭐ {total} of {maxStars} stars</p>
            <p>{game.lesson}</p>
            <RewardNotice studentId={profile.id} eventKey={`game:${game.id}:${profile.id}:${play.id}`} />
            {total < maxStars && <p className="game-xp">Beat your best score to earn more XP.</p>}
            <div className="student-complete">
              <button className="primary-btn" disabled={starting} onClick={start}>Play Again</button>
              <Link className="secondary-btn" to="/student/games">More Games</Link>
            </div>
          </section>
        )}
      </div>
    </>
  )
}
