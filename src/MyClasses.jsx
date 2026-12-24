import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { lecturerSpace } from './lib/rpc'
import { boxTime } from './lib/classes'
import { ask } from './lang'
import ClassCode from './ClassCode'
import ClassTime from './ClassTime'
import './App.css'
import './ManageClasses.css'
import './MyClasses.css'

const FILE = 'supabase/class_sessions.sql'
const newClass = () => ({ id: null, name: '', session: '', description: '', open_from: new Date().setHours(0, 0, 0, 0), open_until: null })
const toBox = (time) => (time ? boxTime(new Date(time)) : '')
const isOver = (item) => item.status === 'closed' || item.status === 'ended'

function ClassForm({ item, onSave, onCancel }) {
  const [form, setForm] = useState({ ...item, description: item.description ?? '', from: toBox(item.open_from), until: toBox(item.open_until) })
  const [busy, setBusy] = useState(false)
  const set = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    await onSave(form)
    setBusy(false)
  }

  return (
    <form className="class-form" onSubmit={save}>
      <h2>{form.id ? 'Edit Class' : 'New Class'}</h2>
      <label htmlFor="my-class-name">Class Name</label>
      <input id="my-class-name" name="name" value={form.name} onChange={set} placeholder="e.g. DIT2A" maxLength={40} autoFocus required />
      <label htmlFor="my-class-session">Session</label>
      <input id="my-class-session" name="session" value={form.session} onChange={set} placeholder="e.g. Session 1 2026/2027" maxLength={40} />
      <div className="class-times">
        <div>
          <label htmlFor="my-class-from">Opens</label>
          <input id="my-class-from" name="from" type="datetime-local" value={form.from} onChange={set} required />
        </div>
        <div>
          <label htmlFor="my-class-until">Closes</label>
          <input id="my-class-until" name="until" type="datetime-local" value={form.until} min={form.from} onChange={set} required />
        </div>
      </div>
      <p className="class-hint">Students can learn in this class only between these times. You can change them later.</p>
      <p className="class-hint">Make a new class for every new session. The old class keeps its results.</p>
      <label htmlFor="my-class-about">Description (optional)</label>
      <textarea id="my-class-about" name="description" rows={2} value={form.description} onChange={set} maxLength={300} />
      <div className="class-actions">
        <button type="submit" className="class-btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save Class'}</button>
        <button type="button" className="class-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function MyClasses() {
  const [classes, setClasses] = useState(null)
  const [ended, setEnded] = useState(false) // show the classes that have ended
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let mounted = true
    lecturerSpace('my_classes').then(({ data, error: loadError }) => {
      if (!mounted) return
      setClasses(data ?? [])
      setError(loadError)
    })
    return () => { mounted = false }
  }, [])

  async function run(name, values, message) {
    setBusy(true)
    setNotice('')
    const { error: runError } = await lecturerSpace(name, values, FILE)
    setError(runError)
    if (!runError) {
      const { data } = await lecturerSpace('my_classes')
      if (data) setClasses(data)
      setNotice(message)
      setForm(null)
      setEnded(false)
    }
    setBusy(false)
  }

  const iso = (time) => (time ? new Date(time).toISOString() : null)
  // from, until: from the form. A class that ends keeps the times it had.
  const save = (item, active = true) => run('save_class_session', {
    p_id: item.id, p_name: item.name, p_session: item.session, p_description: item.description ?? '', p_active: active,
    p_from: iso(item.from ?? item.open_from), p_until: iso(item.until ?? item.open_until),
  }, !item.id ? 'Your class is ready. Give the class code to your students.' : 'Saved.')

  function open(item) {
    setForm(item)
    setError('')
    setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function endClass(item) {
    if (ask('End this class now? Students cannot open or join it any more. All results stay, and you can open it again.')) save(item, false)
  }

  function remove(item) {
    if (ask('Delete this class? This cannot be undone.')) run('delete_my_class', { p_id: item.id }, 'The class is deleted.')
  }

  const shown = classes?.filter((item) => isOver(item) === ended) ?? []
  const old = classes?.filter(isOver).length ?? 0

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">LECTURER PORTAL</span>
          <h1>My Classes 🏫</h1>
          <p>Make a class for each session, then give your students the class code.</p>
        </div>
        {!form && <button type="button" className="primary-btn" onClick={() => open(newClass())}>+ Create Class</button>}
      </header>

      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}
      {form && <ClassForm key={form.id ?? 'new'} item={form} onSave={(values) => save(values)} onCancel={() => setForm(null)} />}

      {!classes && <p className="class-empty">Loading your classes...</p>}
      {old > 0 && (
        <div className="class-actions class-tabs" role="group" aria-label="Show">
          <button type="button" className="class-btn" aria-pressed={!ended} onClick={() => setEnded(false)}>Current classes</button>
          <button type="button" className="class-btn" aria-pressed={ended} onClick={() => setEnded(true)}>Ended classes</button>
        </div>
      )}
      {classes && !error && shown.length === 0 && !form && (
        <section className="class-start">
          <h2>{ended ? 'No ended classes.' : 'Manage your students in one place'}</h2>
          {!ended && <p>Create your first class. Your students join it with a code.</p>}
        </section>
      )}

      <div className="class-cards">
        {shown.map((item) => (
          <article key={item.id} className="class-card">
            {item.session && <span className="class-session" translate="no">{item.session}</span>}
            <h2 translate="no">{item.name}</h2>
            {item.description && <p translate="no">{item.description}</p>}
            <p>{item.students} student{item.students === 1 ? '' : 's'}</p>
            <ClassTime item={item} />
            {!isOver(item) && <ClassCode code={item.code} />}
            <Link className="primary-btn" to={`/lecturer/classes/${item.id}`}>Open Class →</Link>
            <div className="class-actions">
              {/* Open Again: the form asks for a new closing time. */}
              <button type="button" className="class-btn" disabled={busy} onClick={() => open(item)}>{isOver(item) ? 'Open Again' : 'Edit'}</button>
              {!isOver(item) && <button type="button" className="class-btn" disabled={busy} onClick={() => endClass(item)}>End Class</button>}
              {item.students === 0 && <button type="button" className="class-btn danger" disabled={busy} onClick={() => remove(item)}>Delete</button>}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
