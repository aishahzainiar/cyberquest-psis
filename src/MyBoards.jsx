import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { lecturerSpace } from './lib/rpc'
import { KINDS } from './lib/boards'
import { pictureUrl } from './noteArt'
import './App.css'
import './ManageClasses.css'
import './MyClasses.css'
import './Boards.css'

// Lecturers see the boards they made, students see the boards of their classes.
export default function MyBoards() {
  const { profile } = useOutletContext()
  const [boards, setBoards] = useState(null)
  const [error, setError] = useState('')
  const staff = profile.role !== 'student'
  const home = `/${profile.role}/boards`

  useEffect(() => {
    let mounted = true
    lecturerSpace('my_boards').then(({ data, error: loadError }) => {
      if (!mounted) return
      setBoards(data ?? [])
      setError(loadError)
    })
    return () => { mounted = false }
  }, [])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>{staff ? 'My Boards' : 'Class Boards'} 📌</h1>
          <p>{staff ? 'Collect ideas, questions and work from your class on one board.' : 'Share your ideas with your class.'}</p>
        </div>
        {staff && <Link className="primary-btn" to={`${home}/new`}>+ Create Board</Link>}
      </header>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {!boards && <p className="class-empty">Loading the boards...</p>}
      {boards?.length === 0 && !error && (
        <section className="class-start">
          <h2>No boards yet</h2>
          <p>{staff ? 'Create a board and choose who can see it.' : 'The boards of your class will appear here.'}</p>
        </section>
      )}
      <div className="class-cards">
        {boards?.map((board) => (
          <Link key={board.id} className="board-card" to={`${home}/${board.id}`}>
            <span className={`board-cover board-${board.theme}`}><img src={pictureUrl(board.icon) ?? pictureUrl('📍')} alt="" /></span>
            <span className="board-about">
              <small>{KINDS[board.kind].name}</small>
              <strong translate="no">{board.title}</strong>
              <small>{board.posts} note{board.posts === 1 ? '' : 's'}</small>
              {board.classes.length > 0 ? <small translate="no">🏫 {board.classes.join(', ')}</small> : <small>🔒 Only you can see it</small>}
              {!board.mine && <small translate="no">👩‍🏫 {board.owner}</small>}
            </span>
          </Link>
        ))}
      </div>
    </>
  )
}
