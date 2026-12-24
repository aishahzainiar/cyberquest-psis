import { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { pictureUrl } from './noteArt'
import { useRoom, useRoomSounds } from './lib/useRoom'
import { useMaximize } from './lib/useMaximize'
import { dragonText, dueText, playerName, themeOf } from './classThemes'
import Avatar from './Avatar'
import { BossBar, RoomClock, RoomPodium, RoomTracks } from './RoomBoard'
import './App.css'
import './ManageClasses.css'
import './Games.css'
import './ClassGames.css'
import { ask } from './lang'

// The host's screen, made for the projector: lobby, live scores, then the results.
export default function GameHost() {
  const { roomId } = useParams()
  return <Host key={roomId} roomId={roomId} />
}

function Host({ roomId }) {
  const { profile } = useOutletContext()
  const { state, deadline, offline, act } = useRoom('host_game_room', roomId, 2000)
  useRoomSounds(state)
  const [minutes, setMinutes] = useState(5)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [maximized, setMaximized] = useMaximize()
  const home = `/${profile.role}/game-maker`

  async function run(action, args) {
    setBusy(true)
    setError('')
    const { error: actionError } = await act('host_game_room', { p_action: action, ...args })
    setBusy(false)
    if (actionError) setError(actionError.message)
  }

  if (!state) return <p className="class-empty">{offline ? 'No connection. Trying again...' : 'Loading the room...'}</p>
  if (state.status === 'closed') return <p className="class-empty">This room is closed. <Link className="board-link" to={home}>Back to My Quizzes</Link></p>

  const theme = themeOf(state.theme)
  const { players } = state
  return (
    <>
      <Link className="maker-back" to={home}>← Back to My Quizzes</Link>
      <div className={`game room room-${state.theme} ${maximized ? 'maximized' : ''}`}>
        <div className="game-top">
          <strong>{state.title}</strong>
          <span>{state.status === 'playing' && (state.homework ? `Due ${dueText(state.due)}` : <>Game PIN {state.code} <RoomClock deadline={deadline} loud /></>)}</span>
          <button type="button" className="note-maximize" onClick={() => setMaximized(!maximized)}>{maximized ? 'Minimize' : 'Maximize'}</button>
        </div>
        {error && <div className="class-message error" role="alert">{error}</div>}
        {offline && <div className="class-message error" role="alert">No connection. Trying again...</div>}

        {state.status === 'lobby' && (
          <section className="room-lobby">
            <img className="room-picture" src={pictureUrl(theme.picture)} alt="" />
            <h1>{theme.title}</h1>
            <p>{theme.about}</p>
            <p className="room-how">Log in to CYBERQUEST, open <strong>🎯 Join Class Game</strong> and type this game PIN:</p>
            <p className="room-code">{state.code.slice(0, 3)} {state.code.slice(3)}</p>
            <h2 role="status">{players.length === 0 ? 'Waiting for students...' : `${players.length} student${players.length === 1 ? '' : 's'} joined`}</h2>
            <ul className="room-players">
              {players.map((player) => (
                <li key={player.id}>
                  <Avatar picture={player.avatar} color={player.avatar_color} outfit={player.outfit} size={38} />
                  <strong>{playerName(player.name)}</strong>
                  <button type="button" disabled={busy} aria-label={`Remove ${playerName(player.name)}`} title="Remove" onClick={() => run('remove', { p_player: player.id })}>✕</button>
                </li>
              ))}
            </ul>
            <div className="room-start">
              <label htmlFor="room-minutes">Time</label>
              <select id="room-minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                {[3, 5, 7, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n} minutes</option>)}
              </select>
              <button className="primary-btn" disabled={busy || players.length === 0} onClick={() => run('start', { p_minutes: minutes })}>Start the Game 🚀</button>
              <button className="class-btn" disabled={busy} onClick={() => run('cancel')}>Close the Room</button>
            </div>
          </section>
        )}

        {state.status === 'playing' && (
          <>
            {state.homework && <h1 className="room-homework">📝 Homework for {state.class_name}</h1>}
            {state.boss && <BossBar boss={state.boss} />}
            <RoomTracks players={players.slice(0, 10)} theme={theme} />
            {players.length > 10 && <p className="room-more">and {players.length - 10} more players</p>}
            <div className="game-actions">
              <span>{players.length} student{players.length === 1 ? '' : 's'} {state.homework ? `started, ${state.waiting.length} not yet` : 'playing'}</span>
              <button className="primary-btn" disabled={busy} onClick={() => { if (ask(state.homework ? 'Close this homework for everybody now?' : 'End the game for everybody now?')) run('end') }}>{state.homework ? 'Close the Homework' : 'End the Game'} 🏁</button>
            </div>
          </>
        )}

        {state.status === 'ended' && (
          <section className="room-end">
            <h1>{state.boss ? dragonText(state.boss) : players.length ? 'And the winners are...' : 'Nobody played this time'}</h1>
            <RoomPodium players={players} theme={theme} />
          </section>
        )}
      </div>

      {state.questions && <HostReport players={players} waiting={state.waiting ?? []} questions={state.questions} unit={theme.unit} open={state.homework} />}
    </>
  )
}

// Closed at first after a live game, because the podium above may be on the projector.
function HostReport({ players, waiting, questions, unit, open }) {
  return (
    <details className="room-report" open={open}>
      <summary>Show the report for the lecturer (full names)</summary>
      <h2>Students</h2>
      <div className="class-table-wrap">
        <table className="class-table">
          <thead><tr><th>Name</th><th>Student ID</th><th>Questions solved</th><th>Wrong answers</th><th>Score ({unit})</th></tr></thead>
          <tbody>
            {players.map((player) => (
              <tr key={player.id}>
                <td><strong>{player.full_name}</strong><small>{playerName(player.name)}</small></td>
                <td>{player.number || '–'}</td>
                <td>{player.solved} of {questions.length}</td>
                <td>{player.missed}</td>
                <td>{player.score}</td>
              </tr>
            ))}
            {waiting.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.number || '–'}</td>
                <td colSpan={3}>Not started</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Questions, the most difficult first</h2>
      <div className="class-table-wrap">
        <table className="class-table">
          <thead><tr><th>Question</th><th>Students who solved it</th><th>Wrong answers</th></tr></thead>
          <tbody>
            {[...questions].sort((a, b) => b.missed - a.missed).map((question, i) => (
              <tr key={i}>
                <td>{question.text}<small>Answer: {question.answer}</small></td>
                <td>{question.solved} of {players.length}</td>
                <td>{question.missed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
