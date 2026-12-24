import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { fetchMyClasses } from './lib/classes'
import { lecturerSpace } from './lib/rpc'
import { EMPTY_BOARDS, KINDS, newColumn, TEMPLATES, THEMES } from './lib/boards'
import { ask, t } from './lang'
import { pictureUrl } from './noteArt'
import ClassCheckboxes from './ClassCheckboxes'
import './App.css'
import './ManageClasses.css'
import './MyClasses.css'
import './Boards.css'

function BoardChoice({ onChoose }) {
  return (
    <>
      <h2 className="admin-section-title">Start with an empty board</h2>
      <div className="board-kinds">
        {Object.entries(KINDS).map(([kind, { name, about }]) => (
          <button type="button" key={kind} onClick={() => onChoose(EMPTY_BOARDS[kind])}>
            <span className={`board-sketch ${kind}`} aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((n) => <i key={n} />)}</span>
            <strong>{name}</strong>
            <small>{about}</small>
          </button>
        ))}
      </div>
      <h2 className="admin-section-title">Start with a template</h2>
      <div className="board-templates">
        {TEMPLATES.map((template) => (
          <button type="button" key={template.title} onClick={() => onChoose(template)}>
            <img src={pictureUrl(template.icon) ?? pictureUrl('📍')} alt="" />
            <strong>{template.title}</strong>
            <small>{KINDS[template.kind].name}</small>
          </button>
        ))}
      </div>
    </>
  )
}

// start: a template, or a board from the database.
function BoardForm({ start, classes, home }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState(() => ({
    title: t(start.title), description: start.description ?? '', kind: start.kind, theme: start.theme, icon: start.icon,
    columns: (start.columns ?? []).map((column) => (typeof column === 'string' ? newColumn(t(column)) : column)),
    students_post: start.students_post ?? true, show_names: start.show_names ?? true,
    classes: start.classes?.map((item) => item.id) ?? classes.filter((item) => item.id === params.get('class')).map((item) => item.id),
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (values) => setForm({ ...form, ...values })
  // An ended class is not in the list any more, but this board may still have it.
  const choices = [...classes, ...(start.classes ?? []).filter((item) => !classes.some((one) => one.id === item.id))]

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const { data, error: saveError } = await lecturerSpace('save_board', { p_id: start.id ?? null, p_data: form })
    setBusy(false)
    setError(saveError)
    if (data) navigate(`${home}/${data}`)
  }

  async function remove() {
    if (!ask('Delete this board and all its notes? This cannot be undone.')) return
    setBusy(true)
    const { error: deleteError } = await lecturerSpace('delete_board', { p_id: start.id })
    setBusy(false)
    setError(deleteError)
    if (!deleteError) navigate(home)
  }

  return (
    <form className="class-form" onSubmit={save}>
      <label htmlFor="board-title">Title</label>
      <input id="board-title" value={form.title} onChange={(event) => set({ title: event.target.value })} maxLength={80} autoFocus required />
      <label htmlFor="board-description">What should students do? (optional)</label>
      <textarea id="board-description" rows={2} value={form.description} onChange={(event) => set({ description: event.target.value })} maxLength={500} />

      {form.kind !== 'wall' && (
        <fieldset className="board-columns">
          <legend>{form.kind === 'group' ? 'Columns' : 'Steps of the timeline'}</legend>
          {form.columns.map((column, i) => (
            <div key={column.id} className="class-actions">
              <input aria-label={`Name ${i + 1}`} value={column.name} maxLength={60} required
                onChange={(event) => set({ columns: form.columns.map((one) => (one.id === column.id ? { ...one, name: event.target.value } : one)) })} />
              <button type="button" className="class-btn" aria-label={`Remove ${i + 1}`} disabled={form.columns.length === 1}
                onClick={() => set({ columns: form.columns.filter((one) => one.id !== column.id) })}>✕</button>
            </div>
          ))}
          {form.columns.length < 12 && <button type="button" className="class-btn" onClick={() => set({ columns: [...form.columns, newColumn()] })}>+ Add</button>}
        </fieldset>
      )}

      <fieldset className="board-themes">
        <legend>Theme</legend>
        {Object.entries(THEMES).map(([id, name]) => (
          <label key={id}>
            <input type="radio" name="theme" checked={form.theme === id} onChange={() => set({ theme: id })} />
            <span className={`board-${id}`}>{name}</span>
          </label>
        ))}
      </fieldset>

      <ClassCheckboxes classes={choices} selected={form.classes} onChange={(ids) => set({ classes: ids })} />
      <p className="class-hint board-hint">Students of these classes see the board. Without a class, only you see it.</p>

      <label className="class-check"><input type="checkbox" checked={form.students_post} onChange={(event) => set({ students_post: event.target.checked })} />Students can add notes</label>
      <label className="class-check"><input type="checkbox" checked={form.show_names} onChange={(event) => set({ show_names: event.target.checked })} />Students see each other&apos;s usernames</label>
      <p className="class-hint">You always see the full name of every student.</p>

      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-actions">
        <button type="submit" className="class-btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save Board'}</button>
        <Link className="class-btn" to={start.id ? `${home}/${start.id}` : home}>Cancel</Link>
        {start.id && <button type="button" className="class-btn danger" disabled={busy} onClick={remove}>Delete Board</button>}
      </div>
    </form>
  )
}

export default function BoardEditor() {
  const { profile } = useOutletContext()
  const { boardId } = useParams()
  const [start, setStart] = useState(null)
  const [classes, setClasses] = useState(null)
  const [error, setError] = useState('')
  const home = `/${profile.role}/boards`

  useEffect(() => {
    let mounted = true
    fetchMyClasses(profile).then((result) => {
      if (!mounted) return
      if (result.error) setError(result.error.message)
      else setClasses(result.classes)
    })
    if (boardId) {
      lecturerSpace('board_state', { p_board: boardId }).then(({ data, error: loadError }) => {
        if (!mounted) return
        if (data?.manage) setStart(data)
        else setError(loadError || 'This is not your board.')
      })
    }
    return () => { mounted = false }
  }, [profile, boardId])

  return (
    <>
      <Link className="class-back" to={home}>← Back to My Boards</Link>
      <header className="admin-header"><div><h1>{boardId ? 'Edit Board' : 'Create Board'}</h1></div></header>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {!boardId && !start && <BoardChoice onChoose={(choice) => { setStart(choice); window.scrollTo(0, 0) }} />}
      {start && classes && <BoardForm start={start} classes={classes} home={home} />}
    </>
  )
}
