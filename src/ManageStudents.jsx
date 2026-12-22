import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { addClassLinks, setClassLinks } from './lib/classLinks'
import ClassCheckboxes from './ClassCheckboxes'
import './ManageClasses.css'

async function fetchData() {
  const [students, classes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, user_id_number, student_enrolments(class_id)')
      .eq('role', 'student')
      .order('full_name'),
    supabase.from('classes').select('id, class_name, is_active').order('class_name'),
  ])
  return {
    students: students.data?.map(({ student_enrolments: links, ...student }) => ({
      ...student,
      class_ids: links.map((link) => link.class_id),
    })),
    classes: classes.data,
    error: students.error || classes.error,
  }
}

async function updateStudent({ id, full_name, user_id_number, class_ids }, classes) {
  const { error } = await supabase
    .from('profiles')
    .update({ full_name, user_id_number })
    .eq('id', id)
    .select('id')
    .single()
  if (error?.code === '23505') throw new Error(`Student ID "${user_id_number}" is already in use.`)
  if (error) throw error

  await setClassLinks('student_enrolments', 'student_id', id, class_ids, classes)
}

export default function ManageStudents() {
  const [students, setStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null)
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [ticked, setTicked] = useState([])
  const [enrolClass, setEnrolClass] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function showData(result) {
    if (result.error) {
      setError(`Could not load students: ${result.error.message}`)
    } else {
      setStudents(result.students)
      setClasses(result.classes)
    }
    setLoading(false)
  }

  useEffect(() => {
    let mounted = true
    fetchData().then((result) => {
      if (mounted) showData(result)
    })
    return () => { mounted = false }
  }, [])

  const term = search.trim().toLowerCase()
  const visible = students.filter((item) => {
    const inClass = classFilter === 'all' ||
      (classFilter === 'none' ? item.class_ids.length === 0 : item.class_ids.includes(classFilter))
    return inClass && `${item.full_name} ${item.user_id_number ?? ''}`.toLowerCase().includes(term)
  })
  // Hidden rows never count as ticked, so nobody is enrolled unseen.
  const chosen = visible.filter((item) => ticked.includes(item.id)).map((item) => item.id)
  const allChosen = visible.length > 0 && chosen.length === visible.length

  function openForm(values) {
    setError('')
    setNotice('')
    setForm(values)
  }

  function setField(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const message = await action()
      setNotice(message)
      showData(await fetchData())
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function handleSave(e) {
    e.preventDefault()
    run(async () => {
      const values = {
        ...form,
        full_name: form.full_name.trim(),
        user_id_number: form.user_id_number.trim().toUpperCase(),
      }
      if (!values.full_name || !values.user_id_number) {
        throw new Error('Please enter a name and student ID.')
      }
      await updateStudent(values, classes)
      setForm(null)
      return `Student "${values.full_name}" updated.`
    })
  }

  function handleEnrol(e) {
    e.preventDefault()
    run(async () => {
      await addClassLinks('student_enrolments', 'student_id', chosen, [enrolClass])
      setTicked([])
      const name = classes.find((item) => item.id === enrolClass)?.class_name
      return `${chosen.length} student${chosen.length === 1 ? '' : 's'} enrolled in ${name}.`
    })
  }

  function classNames(student) {
    return classes
      .filter((item) => student.class_ids.includes(item.id))
      .map((item) => item.class_name)
      .join(', ')
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">PLATFORM MANAGEMENT</span>
          <h1>Manage Students</h1>
          <p>Enrol registered students in classes and update their details.</p>
        </div>
      </header>

      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}

      {form && (
        <form className="class-form" onSubmit={handleSave}>
          <h2>Edit Student</h2>

          <label htmlFor="student-name">Full Name</label>
          <input id="student-name" name="full_name" value={form.full_name} onChange={setField} required />

          <label htmlFor="student-number">Student ID</label>
          <input id="student-number" name="user_id_number" value={form.user_id_number} onChange={setField} required />

          <ClassCheckboxes
            classes={classes}
            selected={form.class_ids}
            onChange={(class_ids) => setForm({ ...form, class_ids })}
          />

          <div className="class-actions">
            <button className="class-btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save Student'}
            </button>
            <button className="class-btn" type="button" disabled={busy} onClick={() => openForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="class-empty">Loading students...</p>
      ) : students.length === 0 ? (
        !error && <p className="class-empty">No students yet. They appear here after registering through Join Now.</p>
      ) : (
        <>
          <div className="class-toolbar">
            <input
              type="search"
              placeholder="Search name or student ID"
              aria-label="Search students"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select aria-label="Filter by class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="all">All students</option>
              <option value="none">Not enrolled</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.class_name}</option>)}
            </select>
          </div>

          {chosen.length > 0 && !form && (
            <form className="class-toolbar" onSubmit={handleEnrol}>
              <strong>{chosen.length} selected</strong>
              <select aria-label="Class to enrol in" value={enrolClass} onChange={(e) => setEnrolClass(e.target.value)} required>
                <option value="">Choose a class</option>
                {classes.filter((item) => item.is_active).map((item) => (
                  <option key={item.id} value={item.id}>{item.class_name}</option>
                ))}
              </select>
              <button className="class-btn primary" type="submit" disabled={busy}>Enrol</button>
            </form>
          )}

          {visible.length === 0 ? (
            <p className="class-empty">No students match your search.</p>
          ) : (
            <div className="class-table-wrap">
              <table className="class-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Select all shown students"
                        checked={allChosen}
                        onChange={() => setTicked(allChosen ? [] : visible.map((item) => item.id))}
                      />
                    </th>
                    <th>Name</th><th>Student ID</th><th>Classes</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.full_name}`}
                          checked={ticked.includes(item.id)}
                          onChange={() => setTicked(ticked.includes(item.id)
                            ? ticked.filter((id) => id !== item.id)
                            : [...ticked, item.id])}
                        />
                      </td>
                      <td><strong>{item.full_name}</strong></td>
                      <td>{item.user_id_number || '–'}</td>
                      <td>{classNames(item) || 'Not enrolled'}</td>
                      <td>
                        <button
                          className="class-btn"
                          disabled={busy}
                          aria-label={`Edit ${item.full_name}`}
                          onClick={() => openForm({ ...item, user_id_number: item.user_id_number ?? '' })}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  )
}
