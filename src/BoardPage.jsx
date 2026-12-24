import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { lecturerSpace } from './lib/rpc'
import { ask } from './lang'
import { pictureUrl } from './noteArt'
import BoardNote from './BoardNote'
import BoardNoteForm from './BoardNoteForm'
import './App.css'
import './ManageClasses.css'
import './MyClasses.css'
import './Boards.css'

const EVERY = 5000 // how often the notes of the others arrive

export default function BoardPage() {
  const { profile } = useOutletContext()
  const { boardId } = useParams()
  const [board, setBoard] = useState(null)
  const [missing, setMissing] = useState(false)
  const [writing, setWriting] = useState(null) // the note that is being written
  const [error, setError] = useState('')
  const asked = useRef(0) // an older answer on its way is ignored
  const home = `/${profile.role}/boards`

  const load = useCallback(async () => {
    asked.current += 1
    const mine = asked.current
    const { data, error: loadError } = await lecturerSpace('board_state', { p_board: boardId })
    if (mine !== asked.current) return
    setError(loadError)
    if (loadError) return
    if (data) setBoard(data)
    setMissing(!data)
  }, [boardId])

  useEffect(() => {
    const first = setTimeout(load, 0)
    const timer = setInterval(() => { if (!document.hidden) load() }, EVERY)
    return () => { clearTimeout(first); clearInterval(timer); asked.current += 1 }
  }, [load])

  async function run(name, values) {
    const { error: runError } = await lecturerSpace(name, values)
    await load()
    if (runError) setError(runError)
  }

  async function save(values) {
    const { error: saveError } = await lecturerSpace('save_board_post', { p_board: boardId, p_post: writing.id ?? null, p_data: values })
    if (saveError) return saveError
    setWriting(null)
    load()
    return ''
  }

  if (missing) return <><Link className="class-back" to={home}>← Back to the boards</Link><p className="class-empty">This board was not found.</p></>
  if (!board) return error ? <div className="class-message error" role="alert">{error}</div> : <p className="class-empty">Loading the board...</p>

  const write = (note) => { setWriting(note); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const notes = (list) => list.map((note) => (
    <BoardNote key={note.id} note={note} manage={board.manage}
      onLike={() => run('like_board_post', { p_post: note.id, p_like: !note.liked })}
      onEdit={() => write(note)}
      onDelete={() => { if (ask('Delete this note?')) run('delete_board_post', { p_post: note.id }) }} />
  ))

  return (
    <>
      <Link className="class-back" to={home}>← Back to the boards</Link>
      <section className={`class-board board-${board.theme}`}>
        <header className="board-top">
          <img src={pictureUrl(board.icon) ?? pictureUrl('📍')} alt="" />
          <div>
            <h1 translate="no">{board.title}</h1>
            {board.description && <p translate="no">{board.description}</p>}
          </div>
          <div className="class-actions">
            {board.kind === 'wall' && board.can_post && <button type="button" className="primary-btn" onClick={() => write({})}>+ Add Note</button>}
            {board.manage && <Link className="class-btn" to={`${home}/${board.id}/edit`}>⚙️ Edit Board</Link>}
          </div>
        </header>
        {error && <div className="class-message error" role="alert">{error}</div>}
        {!board.can_post && <p className="board-closed">🔒 Only your lecturer adds notes here. You can like them.</p>}
        {writing && <BoardNoteForm key={writing.id ?? writing.column_id ?? 'new'} note={writing} columns={board.columns} onSave={save} onCancel={() => setWriting(null)} />}

        {board.kind === 'wall' ? (
          board.posts.length === 0 ? <p className="board-empty">No notes yet. Be the first!</p> : <div className="board-wall">{notes(board.posts)}</div>
        ) : (
          <div className={`board-lanes ${board.kind}`} tabIndex={0} role="group" aria-label="Columns">
            {board.columns.map((column) => {
              const list = board.posts.filter((note) => note.column_id === column.id)
              return (
                <section key={column.id}>
                  <h2><span translate="no">{column.name}</span> <small>{list.length}</small></h2>
                  {board.can_post && <button type="button" className="board-add" aria-label="Add Note" onClick={() => write({ column_id: column.id })}>+</button>}
                  {notes(list)}
                </section>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
