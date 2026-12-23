import { useEffect, useState } from 'react'
import { fetchMyClasses, nextWeek } from './lib/classes'
import { callInbox, inboxError } from './lib/inbox'
import { CHAPTERS, subtopicPath } from './syllabus'
import ClassCheckboxes from './ClassCheckboxes'

const PLACES = [
  ...CHAPTERS.map(({ number, title, subtopics }) => [`Chapter ${number} · ${title}`, [
    ...subtopics.map(({ code, name }) => [subtopicPath(code), `${code} ${name}`]),
    [`/student/topics/${number}/mission`, `Chapter ${number} Case Study`],
    [`/student/quiz/${number}`, `Chapter ${number} Quiz`],
  ]]),
  ['Practice', [
    ['/student/scenes', '3D Simulations'], ['/student/quiz-games', 'Quiz Games'], ['/student/labs', 'Cyber Labs'],
    ['/student/simulators', 'Tool Simulator'], ['/student/games', 'Cyber Games'],
  ]],
]
const AUDIENCES = [['classes', 'Chosen classes'], ['students', 'All students'], ['lecturers', 'All lecturers'], ['everyone', 'Everyone']]

export default function MessageForm({ profile, onSent, onCancel }) {
  const [classes, setClasses] = useState(null)
  const [form, setForm] = useState({ isTask: true, title: '', text: '', due: nextWeek(), link: '', audience: 'classes', classes: [] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (values) => { setForm({ ...form, ...values }); setError('') }
  const toClasses = form.audience === 'classes'

  useEffect(() => {
    let mounted = true
    fetchMyClasses(profile).then((result) => {
      if (!mounted) return
      if (result.error) setError(`Could not load your classes: ${result.error.message}`)
      setClasses(result.classes ?? [])
    })
    return () => { mounted = false }
  }, [profile])

  async function submit(event) {
    event.preventDefault()
    if (toClasses && form.classes.length === 0) {
      setError('Please choose at least one class.')
      return
    }
    setBusy(true)
    const { data, error: sendError } = await callInbox('send_message', {
      p_title: form.title, p_message: form.text, p_due: form.isTask ? new Date(form.due).toISOString() : null,
      p_link: form.link || null, p_audience: form.audience, p_classes: toClasses ? form.classes : [],
    })
    setBusy(false)
    if (sendError) setError(inboxError(sendError))
    else onSent(data)
  }

  return (
    <form className="class-form inbox-form" onSubmit={submit}>
      <h2>✉️ Send a Task or Message</h2>
      <div className="class-actions" role="group" aria-label="Type">
        <button type="button" className="class-btn" aria-pressed={form.isTask} onClick={() => set({ isTask: true })}>📝 Task</button>
        <button type="button" className="class-btn" aria-pressed={!form.isTask} onClick={() => set({ isTask: false })}>✉️ Message</button>
      </div>

      {profile.role === 'admin' && (
        <>
          <label htmlFor="message-to">Send to</label>
          <select id="message-to" value={form.audience} onChange={(e) => set({ audience: e.target.value })}>
            {AUDIENCES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </>
      )}
      {toClasses && !classes && <p className="class-empty">Loading your classes...</p>}
      {toClasses && classes?.length === 0 && !error && <p className="class-empty">You have no classes yet. Ask your administrator to assign your classes.</p>}
      {toClasses && classes?.length > 0 && <ClassCheckboxes classes={classes} selected={form.classes} onChange={(ids) => set({ classes: ids })} />}

      <label htmlFor="message-title">Title</label>
      <input id="message-title" required maxLength={100} value={form.title} onChange={(e) => set({ title: e.target.value })} />
      <label htmlFor="message-text">Message</label>
      <textarea id="message-text" rows={5} maxLength={2000} value={form.text} onChange={(e) => set({ text: e.target.value })} />
      {form.isTask && (
        <>
          <label htmlFor="message-due">Due date and time</label>
          <input id="message-due" type="datetime-local" required value={form.due} onChange={(e) => set({ due: e.target.value })} />
        </>
      )}
      <label htmlFor="message-link">Page to open (optional)</label>
      <select id="message-link" value={form.link} onChange={(e) => set({ link: e.target.value })}>
        <option value="">No page</option>
        {PLACES.map(([name, links]) => (
          <optgroup key={name} label={name}>{links.map(([path, text]) => <option key={path} value={path}>{text}</option>)}</optgroup>
        ))}
      </select>

      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-actions">
        <button className="class-btn primary" type="submit" disabled={busy || (toClasses && !classes?.length)}>{busy ? 'Sending...' : 'Send'}</button>
        <button className="class-btn" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
