import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { lecturerSpace } from './lib/rpc'
import { ask, dateLocale } from './lang'
import ClassCode from './ClassCode'
import ClassTime from './ClassTime'
import './App.css'
import './ManageClasses.css'
import './MyClasses.css'

async function fetchClass(id) {
  const [classes, students] = await Promise.all([lecturerSpace('my_classes'), lecturerSpace('class_students', { p_id: id })])
  return { item: classes.data?.find((one) => one.id === id), students: students.data, error: classes.error || students.error }
}

// One class of a lecturer: its code and its students.
export default function ClassRoom() {
  const { classId } = useParams()
  const [data, setData] = useState(null)
  const [numbers, setNumbers] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let mounted = true
    fetchClass(classId).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [classId])

  // message: a text, or a function that makes it from the answer.
  async function run(name, values, message) {
    setBusy(true)
    setNotice('')
    const { data: answer, error: runError } = await lecturerSpace(name, { p_id: classId, ...values })
    setError(runError)
    if (!runError) {
      setData(await fetchClass(classId))
      setNotice(typeof message === 'function' ? message(answer) : message)
    }
    setBusy(false)
    return !runError
  }

  async function add(event) {
    event.preventDefault()
    const done = await run('add_class_students', { p_numbers: numbers.split(/[\s,;]+/) }, ({ added, missing }) => {
      setNumbers(missing.join('\n'))
      return `${added} student${added === 1 ? '' : 's'} added.${missing.length ? ` Not registered yet: ${missing.join(', ')}` : ''}`
    })
    if (!done) setNotice('')
  }

  if (!data) return <p className="class-empty">Loading your class...</p>
  if (!data.item) return <div className="class-message error" role="alert">{data.error || 'This class was not found.'}</div>
  const { item, students } = data

  return (
    <>
      <Link className="class-back" to="/lecturer/classes">← Back to My Classes</Link>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">MY CLASS</span>
          <h1 translate="no">{item.full_name}</h1>
          {item.description && <p translate="no">{item.description}</p>}
        </div>
        {item.status && <ClassTime item={item} />}
      </header>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}

      <div className="class-actions class-links">
        <Link className="class-btn" to={`/lecturer?class=${item.id}`}>📊 See Progress</Link>
        <Link className="class-btn" to="/lecturer/game-maker">🕹️ Give a Quiz</Link>
        <Link className="class-btn" to={`/lecturer/boards/new?class=${item.id}`}>📌 Make a Board</Link>
        <Link className="class-btn" to="/lecturer/inbox">🔔 Send a Task</Link>
      </div>

      {!['closed', 'ended'].includes(item.status) && item.is_active ? (
        <div className="class-ways">
          <section className="class-form">
            <h2>Students join with the code</h2>
            <ClassCode code={item.code} />
            <p>Students register, open My Dashboard and type this code.</p>
            <button type="button" className="class-btn" disabled={busy} onClick={() => {
              if (ask('Make a new code? The old code stops working. Students who joined already stay.')) run('new_class_code', {}, 'The new code is ready.')
            }}>New Code</button>
          </section>
          <form className="class-form" onSubmit={add}>
            <h2>Or add them yourself</h2>
            <label htmlFor="class-numbers">Student IDs, one on each line</label>
            <textarea id="class-numbers" rows={3} value={numbers} onChange={(event) => setNumbers(event.target.value)} required />
            <button type="submit" className="class-btn primary" disabled={busy}>Add Students</button>
          </form>
        </div>
      ) : <p className="class-empty">This class has ended. Nobody can join it any more.</p>}

      <h2 className="admin-section-title">Students ({students.length})</h2>
      {students.length === 0 ? <p className="class-empty">No students yet.</p> : (
        <div className="class-table-wrap">
          <table className="class-table">
            <thead><tr><th>Name</th><th>Student ID</th><th>Joined</th><th>Actions</th></tr></thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td translate="no"><strong>{student.full_name}</strong></td>
                  <td translate="no">{student.number || '–'}</td>
                  <td>{student.joined ? new Date(student.joined).toLocaleDateString(dateLocale('en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : '–'}</td>
                  <td><button type="button" className="class-btn danger" disabled={busy} aria-label={`Remove ${student.full_name}`} onClick={() => {
                    if (ask('Remove this student from the class? Their XP and results stay.')) run('remove_class_student', { p_student: student.id }, 'The student is removed.')
                  }}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
