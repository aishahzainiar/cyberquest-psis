import { useState } from 'react'
import { COLORS, STICKERS } from './lib/boards'
import { pictureUrl } from './noteArt'

// Writes a new note, or changes one. onSave answers an error, or an empty text.
export default function BoardNoteForm({ note, columns, onSave, onCancel }) {
  const [form, setForm] = useState({
    title: note.title ?? '', body: note.body ?? '', link: note.link ?? '', color: note.color ?? 'yellow', sticker: note.sticker ?? '', column_id: note.column_id ?? null,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const problem = await onSave(form)
    setBusy(false)
    setError(problem)
  }

  return (
    <form className="class-form note-form" onSubmit={save}>
      <h2>{note.id ? 'Edit Note' : 'New Note'}</h2>
      {columns.length > 0 && (
        <>
          <label htmlFor="note-column">Column</label>
          <select id="note-column" name="column_id" value={form.column_id} onChange={set} translate="no">
            {columns.map((column) => <option key={column.id} value={column.id}>{column.name}</option>)}
          </select>
        </>
      )}
      <label htmlFor="note-title">Title</label>
      <input id="note-title" name="title" value={form.title} onChange={set} maxLength={80} autoFocus />
      <label htmlFor="note-body">Text</label>
      <textarea id="note-body" name="body" rows={4} value={form.body} onChange={set} maxLength={1000} />
      <label htmlFor="note-link">Link (optional)</label>
      <input id="note-link" name="link" type="url" value={form.link} onChange={set} placeholder="https://" maxLength={500} />
      <fieldset className="note-colors">
        <legend>Colour</legend>
        {COLORS.map((color) => (
          <label key={color}><input type="radio" name="color" value={color} checked={form.color === color} onChange={set} aria-label={color} /><span className={`note-${color}`} /></label>
        ))}
      </fieldset>
      <fieldset className="note-colors">
        <legend>Sticker (optional)</legend>
        {['', ...STICKERS].map((sticker) => (
          <label key={sticker || 'none'}>
            <input type="radio" name="sticker" value={sticker} checked={form.sticker === sticker} onChange={set} aria-label={sticker || 'No sticker'} />
            <span>{sticker ? <img src={pictureUrl(sticker)} alt="" /> : '✕'}</span>
          </label>
        ))}
      </fieldset>
      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-actions">
        <button type="submit" className="class-btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save Note'}</button>
        <button type="button" className="class-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
