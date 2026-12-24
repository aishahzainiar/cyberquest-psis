import { useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { pictureUrl } from './noteArt'
import { playerName } from './classThemes'
import './App.css'
import './Games.css'
import './ClassGames.css'

export default function JoinGame() {
  const { profile } = useOutletContext()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState('')

  async function join(event) {
    event.preventDefault()
    setJoining(true)
    setError('')
    const { data, error: joinError } = await supabase.rpc('join_game_room', { p_code: code })
    setJoining(false)
    if (joinError) setError(joinError.code === 'PGRST202' ? 'Class games are not ready yet. Please tell your lecturer.' : joinError.message)
    else navigate(`/student/join/${data}`)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Join Class Game 🎯</h1>
          <p>Play live with your class. Answer questions and win up to 20 XP!</p>
        </div>
      </header>
      <form className="game room room-join" onSubmit={join}>
        <img className="room-picture" src={pictureUrl('🎮')} alt="" />
        <label htmlFor="room-code">Type the 6-digit game PIN on your lecturer&apos;s screen</label>
        <input id="room-code" inputMode="numeric" autoComplete="off" placeholder="000 000" autoFocus value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }} />
        {error && <div className="game-feedback wrong" role="alert"><p>{error}</p></div>}
        <button className="primary-btn" disabled={joining || code.length !== 6}>{joining ? 'Joining...' : 'Join the Game 🚀'}</button>
        <p>You play as <strong>{playerName(profile.username)}</strong>. <Link className="board-link" to="/student/profile">{profile.username ? 'Change it' : 'Choose a username'}</Link></p>
      </form>
    </>
  )
}
