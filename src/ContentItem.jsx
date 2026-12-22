import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { contentError, fetchItems, KINDS } from './lib/content'
import ContentForm from './ContentForm'
import ContentPreview from './ContentPreview'
import MalayForm from './MalayForm'
import { ask, t } from './lang'

function askToDelete(name, title, used) {
  if (!ask(`Delete this ${name.toLowerCase()} for good?\n\n"${title}"`)) return false
  if (used === 0) return true
  const students = `${used} student${used === 1 ? ' has' : 's have'}`
  return window.prompt(t(`${students} already worked on this. Their answers and scores for it will be deleted too. XP that they earned stays.\n\nTo keep their work, press Cancel and use Hide.\n\nType DELETE to go on.`))?.trim().toUpperCase() === 'DELETE'
}

// One item with its buttons. alone: the page is about this item, so there is no Open button.
export default function ContentItem({ kind, row, rows, index = 0, parent, alone, busy: listBusy, onChanged, onDeleted, onMove }) {
  const info = KINDS[kind]
  const title = info.title(row)
  const [open, setOpen] = useState('') // 'view', 'edit' or 'malay'
  const [full, setFull] = useState(row)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const busy = working || listBusy

  async function run(name, args, done) {
    setWorking(true)
    setError('')
    const { error: runError } = await supabase.rpc(name, { p_kind: kind, ...args })
    if (runError) setError(contentError(runError))
    else await done()
    setWorking(false)
  }

  async function toggle(what) {
    if (open === what) {
      setOpen('')
      return
    }
    setError('')
    if (what !== 'view') {
      // The newest version, with the workspace data of a lab.
      setWorking(true)
      const { items, error: loadError } = await fetchItems(kind, { id: row._id })
      setWorking(false)
      if (loadError || !items[0]) {
        setError(loadError ? contentError(loadError) : 'This item no longer exists. Please reload the page.')
        return
      }
      setFull(items[0])
    }
    setOpen(what)
  }

  return (
    <li className={row.is_active === false ? 'hidden-item' : ''}>
      <div className="content-row">
        <div className="content-text">
          <small>{info.detail(row, index)}</small>
          <strong>{title}</strong>
          <span className="content-chips">
            {info.verify && (row._verified_at
              ? <span className="class-status active">✓ Verified{row._verified_by && ` by ${row._verified_by}`}</span>
              : <span className="class-status todo">Not verified</span>)}
            {row.is_active === false && <span className="class-status">Hidden from students</span>}
            {row._used > 0 && <span className="class-status">{row._used} student{row._used === 1 ? '' : 's'}</span>}
          </span>
        </div>
        <div className="content-buttons">
          {info.children && !alone && <Link className="class-btn primary" to={`/admin/content/${kind}/${row._id}`} aria-label={`Open ${title}`}>Open</Link>}
          <button className="class-btn" aria-expanded={open === 'view'} aria-label={`View ${title}`} onClick={() => toggle('view')}>👁 View</button>
          {kind === 'class_game'
            ? <Link className="class-btn" to={`/admin/game-maker/${row._id}`} state={{ from: '/admin/content/class_game' }} aria-label={`Edit ${title}`}>✏️ Edit</Link>
            : <button className="class-btn" aria-expanded={open === 'edit'} aria-label={`Edit ${title}`} disabled={busy || open === 'edit'} onClick={() => toggle('edit')}>✏️ Edit</button>}
          {kind !== 'class_game' && <button className="class-btn" aria-expanded={open === 'malay'} aria-label={`Malay of ${title}`} disabled={busy || open === 'malay'} onClick={() => toggle('malay')}>🌐 Malay</button>}
          {info.verify && (
            <button className="class-btn verify" aria-label={`${row._verified_at ? 'Unverify' : 'Verify'} ${title}`} disabled={busy} onClick={() => run('content_verify', { p_ids: [row._id], p_verified: !row._verified_at }, onChanged)}>
              {row._verified_at ? 'Unverify' : '✓ Verify'}
            </button>
          )}
          {info.hide && (
            <button
              className="class-btn" aria-label={`${row.is_active ? 'Hide' : 'Show'} ${title}`} disabled={busy}
              onClick={() => run('content_save', { p_id: row._id, p_parent: null, p_values: { is_active: !row.is_active } }, onChanged)}
            >
              {row.is_active ? 'Hide' : 'Show'}
            </button>
          )}
          {info.copy && !alone && <button className="class-btn" aria-label={`Copy ${title}`} disabled={busy} onClick={() => run('content_copy', { p_id: row._id }, () => onChanged(kind === 'class_game' ? 'The copy is in your Game Maker.' : 'The copy is hidden until you show it.'))}>Copy</button>}
          {onMove && (
            <>
              <button className="class-btn" aria-label={`Move ${title} up`} disabled={busy || index === 0} onClick={() => onMove(-1)}>↑</button>
              <button className="class-btn" aria-label={`Move ${title} down`} disabled={busy || index === rows.length - 1} onClick={() => onMove(1)}>↓</button>
            </>
          )}
          <button
            className="class-btn danger" aria-label={`Delete ${title}`} disabled={busy}
            onClick={() => askToDelete(info.name, title, row._used) && run('content_delete', { p_id: row._id, p_with_work: row._used > 0 }, onDeleted)}
          >
            Delete
          </button>
        </div>
      </div>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {open === 'view' && <ContentPreview kind={kind} row={row} />}
      {open === 'malay' && <MalayForm kind={kind} row={full} onCancel={() => setOpen('')} onSaved={() => { setOpen(''); onChanged('Saved.') }} />}
      {open === 'edit' && (
        <ContentForm kind={kind} row={full} rows={rows} parent={parent ?? null} onCancel={() => setOpen('')} onSaved={() => { setOpen(''); onChanged('Saved.') }} />
      )}
    </li>
  )
}
