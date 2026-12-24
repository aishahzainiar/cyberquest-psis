import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { pictureUrl } from './noteArt'
import { useRoom, useRoomSounds } from './lib/useRoom'
import { useMaximize } from './lib/useMaximize'
import { playSound } from './lib/sound'
import { dragonText, dueText, playerName, prizeText, themeOf } from './classThemes'
import Avatar from './Avatar'
import RewardNotice from './RewardNotice'
import { BossBar, RoomClock, RoomPodium, RoomTracks } from './RoomBoard'
import './App.css'
import './Games.css'
import './ClassGames.css'

// The student's screen of a live class game.
export default function ClassGame() {
  const { roomId } = useParams()
  return <Room key={roomId} roomId={roomId} />
}

function Room({ roomId }) {
  const { profile } = useOutletContext()
  const { state, deadline, offline, act } = useRoom('play_game_room', roomId, 3000)
  useRoomSounds(state)
  const [answered, setAnswered] = useState(null) // { question, choice, is_correct, answer, points }
  const [prize, setPrize] = useState(null)
  const [sending, setSending] = useState(null) // the number of the button that was pressed
  const [error, setError] = useState('')
  const [readNews, setReadNews] = useState(null)
  const [maximized, setMaximized] = useMaximize()

  // The game moves into view when a new part starts.
  const frameRef = useRef(null)
  const status = state?.status
  useEffect(() => { frameRef.current?.scrollIntoView({ block: 'start' }) }, [status])

  async function send(button, action, args) {
    setSending(button)
    setError('')
    const { data, error: sendError } = await act(action, args)
    setSending(null)
    if (sendError) setError('That did not arrive. Check your internet and try again.')
    return data
  }

  async function answer(choice) {
    const { question, turn } = state
    const data = await send(choice, 'answer_game_room', { p_turn: turn, p_choice: choice })
    if (!data?.result) return
    playSound(data.result.is_correct ? 'right' : 'wrong')
    setAnswered({ question, choice, ...data.result })
  }

  async function openPrize(pick) {
    const data = await send(pick, 'open_game_prize')
    if (!data?.prize) return
    playSound(data.prize.amount < 0 ? 'wrong' : 'coin')
    setPrize(data.prize)
  }

  if (!state) return <p>{offline ? 'No connection. Trying again...' : 'Loading the game...'}</p>
  if (state.status === 'closed') return <p>This game is closed. <Link className="board-link" to="/student/join">Join another game</Link></p>

  const theme = themeOf(state.theme)
  const me = state.players.find((player) => player.is_me)
  // The last answer and prize of homework are shown before its end screen.
  const playing = state.status === 'playing' || (state.homework && Boolean(answered || prize))
  const news = state.news && state.news.id !== readNews ? state.news : null

  return (
    <div ref={frameRef} className={`game room room-${state.theme} ${maximized ? 'maximized' : ''}`}>
      <div className="game-top">
        <strong>{state.title}</strong>
        <span>{playing && (state.homework ? `Due ${dueText(state.due)}` : <RoomClock deadline={deadline} />)}</span>
        <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>{maximized ? 'Minimize' : 'Maximize'}</button>
      </div>
      {offline && <div className="game-feedback wrong" role="alert"><p>No connection. Trying again...</p></div>}

      {state.status === 'lobby' && (
        <section className="room-lobby" role="status">
          <img className="room-picture" src={pictureUrl(theme.picture)} alt="" />
          <h1>{theme.title}</h1>
          <p>{theme.about}</p>
          <div className="room-me"><Avatar picture={me.avatar} color={me.avatar_color} outfit={me.outfit} size={56} /><strong>You are in, {playerName(me.name)}!</strong></div>
          <p>Wait for your lecturer to start. {state.player_count} student{state.player_count === 1 ? '' : 's'} joined.</p>
        </section>
      )}

      {playing && (
        <>
          <div className="room-score">
            <Avatar picture={me.avatar} color={me.avatar_color} outfit={me.outfit} size={40} />
            <strong>{state.score} {theme.unit}</strong>
            <span>Rank {me.rank} of {state.player_count}</span>
            {state.homework && <span>✅ {state.solved} of {state.question_count} solved</span>}
            {state.streak > 1 && <span className="room-streak">🔥 {state.streak} in a row</span>}
          </div>
          {news && (
            <div className="room-news" role="alert">
              <span>🦹 {playerName(news.name)} took {news.amount} {theme.unit} from you!</span>
              <button type="button" aria-label="Close" onClick={() => setReadNews(news.id)}>✕</button>
            </div>
          )}
          {state.boss && <BossBar boss={state.boss} />}
          {error && <div className="game-feedback wrong" role="alert"><p>{error}</p></div>}

          {answered ? (
            <Result theme={theme} answered={answered} onNext={() => setAnswered(null)} />
          ) : prize ? (
            <Prize theme={theme} prize={prize} onNext={() => setPrize(null)} />
          ) : state.prize_ready ? (
            <section className="room-picks">
              <h2>{theme.pickTitle}</h2>
              <div>
                {theme.picks.map(([picture, name], i) => (
                  <button type="button" key={name} className={sending === i ? 'opening' : ''} disabled={sending !== null} onClick={() => openPrize(i)}>
                    <img src={pictureUrl(picture)} alt="" />{name}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <Question question={state.question} sending={sending} onAnswer={answer} />
          )}

          <h2 className="room-top5">Top players</h2>
          <RoomTracks players={state.players} theme={theme} />
        </>
      )}

      {state.status === 'ended' && !playing && (
        <section className="room-end" role="status">
          <h1>{endTitle(state, me)}</h1>
          <RoomPodium players={state.players} theme={theme} />
          <p>You scored <strong>{state.score} {theme.unit}</strong> and solved <strong>{state.solved} of {state.question_count}</strong> questions.</p>
          {state.homework && !state.closed && <p>Your classmates can still play, so the ranks may change until {dueText(state.due)}.</p>}
          <RewardNotice studentId={profile.id} eventKey={state.event_key} />
          <Link className="primary-btn" to={`/${profile.role}`}>Back to My Dashboard</Link>
        </section>
      )}
    </div>
  )
}

function endTitle(state, me) {
  if (state.homework && !state.closed) return 'Homework done! 🎉'
  return state.boss ? dragonText(state.boss) : `You finished in place ${me.rank}!`
}

function Question({ question, sending, onAnswer }) {
  return (
    <section className="room-question">
      <h2>{question.text}</h2>
      <div className="room-options">
        {question.options.map((text, i) => (
          <button type="button" key={i} className={sending === i ? 'opening' : ''} disabled={sending !== null} onClick={() => onAnswer(i)}>
            <b aria-hidden="true">{'ABCD'[i]}</b><span>{text}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function Result({ theme, answered, onNext }) {
  const { question, is_correct: right, answer, choice, points } = answered
  return (
    <section className={`room-result ${right ? 'right' : 'wrong'}`} role="status">
      <img src={pictureUrl(right ? '🎉' : '💡')} alt="" />
      <h2>{right ? 'Right!' : 'Not this time'}</h2>
      {points > 0 && <p className="room-points">+{points} {theme.unit}</p>}
      {!right && (
        <>
          <p>{question.text}</p>
          <p>You chose: {question.options[choice]}</p>
          <p className="room-answer">The right answer: <strong>{question.options[answer]}</strong></p>
          <p>This question comes back later. Remember it!</p>
        </>
      )}
      <button type="button" className="primary-btn" autoFocus onClick={onNext}>{right && theme.picks ? theme.pickTitle : 'Next Question →'}</button>
    </section>
  )
}

function Prize({ theme, prize, onNext }) {
  const [picture, title, text] = prizeText(theme, prize)
  return (
    <section className={`room-result ${prize.amount < 0 ? 'wrong' : 'right'}`} role="status">
      <img src={pictureUrl(picture)} alt="" />
      <h2>{title}</h2>
      <p className="room-points">{text}</p>
      <button type="button" className="primary-btn" autoFocus onClick={onNext}>Next Question →</button>
    </section>
  )
}
