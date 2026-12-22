import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { contentError, fetchItems, KINDS } from './lib/content'
import ContentForm from './ContentForm'
import ContentItem from './ContentItem'
import { ask, t } from './lang'

// All items of one kind, with a search, filters and a form for a new one.
export default function ContentList({ kind, parent, find = '', onChanged }) {
  const info = KINDS[kind]
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [search, setSearch] = useState(find)
  const [filter, setFilter] = useState('all')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(() => fetchItems(kind, { parent }).then(setData), [kind, parent])
  useEffect(() => { load() }, [load])

  async function changed(message = '') {
    setNotice(message)
    setError('')
    await load()
    onChanged?.()
  }

  // Runs a database function, then loads the list again.
  async function run(name, args, message) {
    setBusy(true)
    const { data: result, error: runError } = await supabase.rpc(name, { p_kind: kind, ...args })
    if (runError) {
      setNotice('')
      setError(contentError(runError))
    } else {
      await changed(message)
    }
    setBusy(false)
    return runError ? null : result
  }

  if (!data) return <p className="class-empty">Loading {info.plural}...</p>
  if (data.error) return <div className="class-message error" role="alert">{contentError(data.error)}</div>

  const rows = data.items
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = rows.map((row, index) => ({ row, index })).filter(({ row, index }) => {
    const text = `${info.title(row)} ${t(info.title(row))} ${info.detail(row, index)}`.toLowerCase()
    if (!words.every((word) => text.includes(word))) return false
    if (filter === 'todo') return !row._verified_at
    if (filter === 'done') return row._verified_at
    return filter !== 'hidden' || !row.is_active
  })
  const todo = shown.filter(({ row }) => !row._verified_at).map(({ row }) => row._id)
  const whole = shown.length === rows.length

  function move(index, step) {
    const ids = rows.map((row) => row._id)
    ;[ids[index], ids[index + step]] = [ids[index + step], ids[index]]
    return run('content_order', { p_parent: parent, p_ids: ids })
  }

  async function copyLab(id) {
    const copy = await run('content_copy', { p_id: id })
    if (copy) navigate(`/admin/content/${kind}/${copy}`)
  }

  return (
    <section className="content-section" aria-label={info.plural}>
      <div className="class-toolbar">
        {rows.length > 5 && <input type="search" placeholder={`Search ${info.plural}`} aria-label={`Search ${info.plural}`} value={search} onChange={(event) => setSearch(event.target.value)} />}
        {info.verify && (
          <select aria-label="Filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">All</option>
            <option value="todo">Not verified</option>
            <option value="done">Verified</option>
            {info.hide && <option value="hidden">Hidden</option>}
          </select>
        )}
        {info.verify && (
          <button
            className="class-btn" disabled={busy || todo.length === 0}
            onClick={() => ask(`Mark ${todo.length} item${todo.length === 1 ? '' : 's'} as verified? Do this only after you have checked them.`) && run('content_verify', { p_ids: todo, p_verified: true }, `${todo.length} verified.`)}
          >
            ✓ Verify All Shown ({todo.length})
          </button>
        )}
        {info.add && <button className="class-btn primary" disabled={adding} onClick={() => { setAdding(true); setNotice('') }}>+ Add {info.name}</button>}
        {!info.add && info.children && rows.length > 0 && (
          <select aria-label={`Add a ${info.name}`} disabled={busy} value="" onChange={(event) => copyLab(event.target.value)}>
            <option value="" disabled>+ Add {info.name}: start from a copy of...</option>
            {shown.map(({ row }) => <option key={row._id} value={row._id}>{info.title(row)}</option>)}
          </select>
        )}
      </div>

      {notice && <div className="class-message success" role="status">{notice}</div>}
      {error && <div className="class-message error" role="alert">{error}</div>}
      {adding && (
        <ContentForm
          kind={kind} rows={rows} parent={parent}
          onCancel={() => setAdding(false)}
          onSaved={(id) => {
            setAdding(false)
            if (info.children) navigate(`/admin/content/${kind}/${id}`)
            else changed(`The new ${info.name.toLowerCase()} is saved.`)
          }}
        />
      )}

      {rows.length === 0 && !adding && <p className="class-empty">Nothing here yet.</p>}
      {rows.length > 0 && shown.length === 0 && <p className="class-empty">Nothing matches your search.</p>}
      <ul className="content-list">
        {shown.map(({ row, index }) => (
          <ContentItem
            key={row._id} kind={kind} row={row} rows={rows} index={index} parent={parent}
            onChanged={changed} onDeleted={() => changed('Deleted.')}
            onMove={info.order && whole ? (step) => move(index, step) : null} busy={busy}
          />
        ))}
      </ul>
    </section>
  )
}
