import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { contentError, fetchItems, gameOf, KINDS } from './lib/content'
import ContentItem from './ContentItem'
import ContentList from './ContentList'
import './ManageClasses.css'
import './Content.css'

const PARENTS = { note: 'topic', pop: 'topic', mission: 'topic', question: 'topic', practice: 'topic', step: 'mission' }

// One item with everything inside it, such as a topic with its notes, or a lab with its tasks.
function Parent({ kind, id }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const { children, name } = KINDS[kind]
  const tab = children.includes(params.get('show')) ? params.get('show') : children[0]

  // Asked again after a change inside, because the item then needs a new check.
  const load = useCallback(() => fetchItems(kind, { id }).then(setData), [kind, id])
  useEffect(() => { load() }, [load])

  if (!data) return <p className="class-empty">Loading...</p>
  if (data.error) return <div className="class-message error" role="alert">{contentError(data.error)}</div>
  const row = data.items[0]
  if (!row) return <p className="class-empty">This item was not found.</p>
  const up = row.topic_id ? `/admin/content/topic/${row.topic_id}?show=${kind}` : `/admin/content/${kind}`

  return (
    <>
      <Link className="student-back" to={kind === 'topic' ? '/admin/content' : up}>← Back</Link>
      <header className="admin-header">
        <div><span className="admin-eyebrow">{name.toUpperCase()}</span><h1>{KINDS[kind].title(row)}</h1></div>
      </header>
      <ul className="content-list">
        <ContentItem kind={kind} row={row} parent={row.topic_id} alone onChanged={load} onDeleted={() => navigate(up, { replace: true })} />
      </ul>
      <div className="class-actions content-tabs" role="group" aria-label="Show">
        {children.length > 1 && children.map((child) => (
          <button key={child} className="class-btn" aria-pressed={tab === child} onClick={() => setParams({ show: child }, { replace: true })}>{KINDS[child].icon} {KINDS[child].plural}</button>
        ))}
      </div>
      <ContentList key={tab} kind={tab} parent={id} onChanged={load} />
    </>
  )
}

export default function ContentPage() {
  const { kind, id } = useParams()
  const [params] = useSearchParams()
  const info = KINDS[kind]
  const game = kind === 'level' ? gameOf(id) : null

  if (!info || (kind === 'level' && !game) || (id && !game && !info.children) || (!id && PARENTS[kind])) {
    return <p className="class-empty">This page was not found. <Link className="student-back" to="/admin/content">Back to the Content Manager</Link></p>
  }
  if (id && !game) return <Parent key={`${kind}-${id}`} kind={kind} id={id} />

  return (
    <>
      <Link className="student-back" to="/admin/content">← Back to the Content Manager</Link>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{info.plural.toUpperCase()}</span>
          <h1>{game ? game.title : info.plural} {info.icon}</h1>
          {game && <p>Every play uses {game.levels} random levels, from easy to hard. More levels make every play different.</p>}
          {kind === 'summit' && <p>Every play uses 8 random messages. More messages make every play different.</p>}
          {kind === 'sim' && <p>Hidden labs cannot be opened by lecturers. Lecturers open the visible ones for their classes.</p>}
          {kind === 'class_game' && <p>Games that lecturers made in the Game Maker. Copy one to use it in your own Game Maker.</p>}
        </div>
      </header>
      <ContentList key={`${kind}-${id}`} kind={kind} parent={id} find={params.get('find') ?? ''} />
    </>
  )
}
