import { useEffect, useRef, useState } from 'react'
import { pictureUrl } from './noteArt'
import { playerName } from './classThemes'
import { playSound } from './lib/sound'
import Avatar from './Avatar'
import './Leaderboard.css'

// Parts of a live class game that the host and the students both see.

// loud: the last ten seconds tick. Only the host's screen does that.
export function RoomClock({ deadline, loud = false }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  const ticked = useRef(11) // every second ticks once, also when the clock is corrected
  useEffect(() => {
    if (!loud || left <= 0 || left >= ticked.current) return
    ticked.current = left
    playSound('tick')
  }, [loud, left])
  return <b className={`room-clock ${left <= 30 ? 'hurry' : ''}`} role="timer">⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>
}

export function BossBar({ boss }) {
  return (
    <div className="room-boss">
      <img key={boss.number} src={pictureUrl(boss.number % 2 ? '🐉' : '🐲')} alt="" />
      <div>
        <strong>Dragon {boss.number}</strong>
        <div className="boss-hp" role="img" aria-label={`${boss.left} of ${boss.hp} health left`}><i style={{ width: `${(boss.left / boss.hp) * 100}%` }}></i></div>
        <small>{boss.left} of {boss.hp} health left</small>
      </div>
    </div>
  )
}

// Every player moves along a track. The leader is always near the end of it.
export function RoomTracks({ players, theme }) {
  const best = Math.max(1, ...players.map((player) => player.score))
  return (
    <ol className="room-tracks">
      {players.map((player, i) => (
        <li key={player.id ?? i} className={player.is_me ? 'me' : ''}>
          <span className="track-rank">{player.rank}</span>
          <div className="track">
            <i style={{ width: `${(player.score / best) * 100}%` }}></i>
            <Avatar picture={player.avatar} color={player.avatar_color} outfit={player.outfit} size={34} />
            <strong>{playerName(player.name)}{player.is_me && <em>You</em>}</strong>
          </div>
          <b>{player.score} <small>{theme.unit}</small></b>
        </li>
      ))}
    </ol>
  )
}

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

export function RoomPodium({ players, theme }) {
  return (
    <div className="board">
      <ol className="board-podium">
        {players.slice(0, 3).map((player, i) => (
          <li key={player.id ?? i} className={`place-${i + 1} ${player.is_me ? 'me' : ''}`}>
            <Avatar picture={player.avatar} color={player.avatar_color} outfit={player.outfit} size={i === 0 ? 96 : 76} />
            <strong>{playerName(player.name)}{player.is_me && <em>You</em>}</strong>
            <div className="podium-step">
              <span role="img" aria-label={`Rank ${player.rank}`}>{MEDALS[player.rank]}</span>
              <b>{player.score}</b>
              <small>{theme.unit}</small>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
