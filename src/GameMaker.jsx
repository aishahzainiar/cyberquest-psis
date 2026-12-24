import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { pictureUrl } from './noteArt'
import { dueText, themeOf } from './classThemes'
import HomeworkForm from './HomeworkForm'
import './App.css'
import './Student.css'
import './ManageClasses.css'
import './ClassGames.css'
import { ask } from './lang'

// An admin may read the games of every lecturer, so this asks only for their own.
async function fetchGames(ownerId) {
  const [games, rooms] = await Promise.all([
    supabase.from('class_games').select('id, title, theme, questions').eq('owner_id', ownerId).order('updated_at', { ascending: false }),
    supabase.from('game_rooms').select('id, title, theme, status, created_at, ends_at, classes(class_name)').neq('status', 'lobby')
      .order('created_at', { ascending: false }).limit(50),
  ])
  return { games: games.data, rooms: rooms.data, error: games.error || rooms.error }
}

export default function GameMaker() {
  const { profile } = useOutletContext()
  const navigate = useNavigate()
  const saved = useLocation().state?.notice
  const [notice, setNotice] = useState(saved)
  const [homework, setHomework] = useState(null) // the game that is being given
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const home = `/${profile.role}/game-maker`

  useEffect(() => {
    let mounted = true
    fetchGames(profile.id).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [profile.id])

  async function openRoom(game) {
    setBusy(true)
    setError('')
    const { data: room, error: roomError } = await supabase.rpc('open_game_room', { p_game: game.id })
    setBusy(false)
    if (roomError) setError(`Could not open the room: ${roomError.message}`)
    else navigate(`${home}/room/${room}`)
  }

  async function removeGame(game) {
    if (!ask(`Delete "${game.title}"? Its past results stay.`)) return
    setBusy(true)
    setError('')
    const { error: deleteError } = await supabase.from('class_games').delete().eq('id', game.id)
    setBusy(false)
    if (deleteError) setError(`Could not delete the game: ${deleteError.message}`)
    else setData({ ...data, games: data.games.filter((item) => item.id !== game.id) })
  }

  function chooseHomework(game) {
    setNotice('')
    setError('')
    setHomework(game)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function homeworkGiven(message, problem) {
    setHomework(null)
    setNotice(message)
    setError(problem)
    setData(await fetchGames(profile.id))
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>My Quizzes 🕹️</h1>
          <p>Write your questions and choose a theme. Students join a live quiz with the game PIN.</p>
        </div>
        <Link className="primary-btn" to={`${home}/new`}>+ Create a Quiz</Link>
      </header>

      {notice && <div className="class-message success" role="status">{notice}</div>}
      {error && <div className="class-message error" role="alert">{error}</div>}
      {homework && (
        <HomeworkForm key={homework.id} profile={profile} game={homework} onDone={homeworkGiven} onCancel={() => setHomework(null)} />
      )}
      {!data && <p className="class-empty">Loading your quizzes...</p>}
      {data?.error && (
        <div className="class-message error" role="alert">
          {['42P01', 'PGRST205'].includes(data.error.code)
            ? 'My Quizzes is not in the database yet. Run supabase/class_games.sql first.'
            : `Could not load your games: ${data.error.message}`}
        </div>
      )}
      {data?.games?.length === 0 && <p className="class-empty">No quizzes yet. Create your first one!</p>}

      <div className="topic-grid">
        {data?.games?.map((game) => {
          const theme = themeOf(game.theme)
          return (
            <article className="topic-card" key={game.id}>
              <div className={`topic-art ${theme.color}`}><img className="topic-hero" src={pictureUrl(theme.picture)} alt="" /></div>
              <div className="topic-info maker-card">
                <span className="topic-label">{theme.title}</span>
                <h3>{game.title}</h3>
                <p>{game.questions.length} question{game.questions.length === 1 ? '' : 's'}</p>
                <button className="topic-btn" disabled={busy} onClick={() => openRoom(game)}>Play Live →</button>
                <div className="class-actions">
                  <button className="class-btn" disabled={busy} aria-label={`Give ${game.title} as homework`} onClick={() => chooseHomework(game)}>📝 Homework</button>
                  <Link className="class-btn" to={`${home}/${game.id}`} aria-label={`Edit ${game.title}`}>Edit</Link>
                  <button className="class-btn danger" disabled={busy} aria-label={`Delete ${game.title}`} onClick={() => removeGame(game)}>Delete</button>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {data?.rooms?.length > 0 && (
        <>
          <h2 className="admin-section-title maker-past">Recent games and homework</h2>
          <div className="class-table-wrap">
            <table className="class-table">
              <thead><tr><th>Game</th><th>Type</th><th>Theme</th><th>Date</th><th>Results</th></tr></thead>
              <tbody>
                {data.rooms.map((room) => (
                  <tr key={room.id}>
                    <td><strong>{room.title}</strong></td>
                    <td>{room.classes ? `📝 Homework ${room.classes.class_name}` : '🎯 Live'}</td>
                    <td>{themeOf(room.theme).title}</td>
                    <td>{room.classes ? `Due ${dueText(room.ends_at)}` : dueText(room.created_at)}</td>
                    <td><Link className="class-btn" to={`${home}/room/${room.id}`}>{room.status !== 'playing' ? 'View results' : room.classes ? 'View progress' : 'Go back to the game'}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
