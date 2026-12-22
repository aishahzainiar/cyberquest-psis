import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './ManageClasses.css'

const EMPTY_FORM = { id: '', isNew: true, full_name: '', user_id_number: '', class_ids: [] }

async function fetchData() {
  const [lecturers, students, classes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, user_id_number, lecturer_classes(class_id)')
      .eq('role', 'lecturer')
      .order('full_name'),
    supabase
      .from('profiles')
      .select('id, full_name, user_id_number')
      .eq('role', 'student')
      .order('full_name'),
    supabase.from('classes').select('id, class_name, is_active').order('class_name'),
  ])
  return {
    lecturers: lecturers.data,
    students: students.data,
    classes: classes.data,
    error: lecturers.error || students.error || classes.error,
  }
}

// Also turns a registered account into a lecturer.
async function saveLecturer(id, { full_name, user_id_number, class_ids }, classes) {
  const { error } = await supabase
    .from('profiles')
    .update({ full_name, user_id_number, role: 'lecturer' })
    .eq('id', id)
    .select('id')
    .single()
  if (error?.code === '23505') throw new Error(`Staff ID "${user_id_number}" is already in use.`)
  if (error) throw error

  if (class_ids.length > 0) {
    const { error: addError } = await supabase
      .from('lecturer_classes')
      .upsert(
        class_ids.map((class_id) => ({ lecturer_id: id, class_id })),
        { onConflict: 'lecturer_id,class_id', ignoreDuplicates: true }
      )
    if (addError) throw addError
  }

  const unticked = classes.map((item) => item.id).filter((classId) => !class_ids.includes(classId))
  if (unticked.length > 0) {
    const { error: removeError } = await supabase
      .from('lecturer_classes')
      .delete()
      .eq('lecturer_id', id)
      .in('class_id', unticked)
    if (removeError) throw removeError
  }
}

async function removeLecturer(id) {
  const { error: classError } = await supabase
    .from('lecturer_classes')
    .delete()
    .eq('lecturer_id', id)
  if (classError) throw classError

  const { error } = await supabase
    .from('profiles')
    .update({ role: 'student' })
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw error
}

export default function ManageLecturers() {
  const [lecturers, setLecturers] = useState([])
  const [students, setStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function showData(result) {
    if (result.error) {
      setError(`Could not load lecturers: ${result.error.message}`)
    } else {
      setLecturers(result.lecturers)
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

  function openForm(values) {
    setError('')
    setNotice('')
    setForm(values)
  }

  function setField(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function chooseAccount(e) {
    const account = students.find((item) => item.id === e.target.value)
    setForm({
      ...form,
      id: account?.id ?? '',
      full_name: account?.full_name ?? '',
      user_id_number: account?.user_id_number ?? '',
    })
  }

  function toggleClass(classId) {
    setForm({
      ...form,
      class_ids: form.class_ids.includes(classId)
        ? form.class_ids.filter((id) => id !== classId)
        : [...form.class_ids, classId],
    })
  }

  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const message = await action()
      setForm(null)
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
        full_name: form.full_name.trim(),
        user_id_number: form.user_id_number.trim().toUpperCase(),
        class_ids: form.class_ids,
      }
      if (!values.full_name || !values.user_id_number) {
        throw new Error('Please enter a name and staff ID.')
      }
      await saveLecturer(form.id, values, classes)
      return `Lecturer "${values.full_name}" ${form.isNew ? 'added' : 'updated'}.`
    })
  }

  function handleRemove(item) {
    if (!window.confirm(
      `Remove lecturer access for "${item.full_name}"? Their classes will be unassigned and the account becomes a student account.`
    )) return
    run(async () => {
      await removeLecturer(item.id)
      return `"${item.full_name}" is no longer a lecturer.`
    })
  }

  function classNames(lecturer) {
    const ids = lecturer.lecturer_classes.map((link) => link.class_id)
    return classes.filter((item) => ids.includes(item.id)).map((item) => item.class_name).join(', ')
  }

  // Inactive classes are offered only when already ticked.
  const classOptions = form
    ? classes.filter((item) => item.is_active || form.class_ids.includes(item.id))
    : []

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">PLATFORM MANAGEMENT</span>
          <h1>Manage Lecturers</h1>
          <p>Give registered users lecturer access and assign their classes.</p>
        </div>
        {!form && (
          <button className="class-btn primary" disabled={busy || loading} onClick={() => openForm(EMPTY_FORM)}>
            + Add Lecturer
          </button>
        )}
      </header>

      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}

      {form && (
        <form className="class-form" onSubmit={handleSave}>
          <h2>{form.isNew ? 'Add Lecturer' : 'Edit Lecturer'}</h2>

          {form.isNew && (
            <>
              <label htmlFor="lecturer-account">Registered Account</label>
              <select id="lecturer-account" value={form.id} onChange={chooseAccount} required>
                <option value="">Select an account</option>
                {students.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.full_name}{item.user_id_number && ` (${item.user_id_number})`}
                  </option>
                ))}
              </select>
              <p className="class-hint">Not listed? Ask the lecturer to register through Join Now first.</p>
            </>
          )}

          <label htmlFor="lecturer-name">Full Name</label>
          <input id="lecturer-name" name="full_name" value={form.full_name} onChange={setField} required />

          <label htmlFor="lecturer-staff-id">Staff ID</label>
          <input id="lecturer-staff-id" name="user_id_number" value={form.user_id_number} onChange={setField} required />

          <fieldset className="class-options">
            <legend>Classes</legend>
            {classOptions.length === 0 && <p className="class-empty">No active classes.</p>}
            {classOptions.map((item) => (
              <label className="class-check" key={item.id}>
                <input
                  type="checkbox"
                  checked={form.class_ids.includes(item.id)}
                  onChange={() => toggleClass(item.id)}
                />
                {item.class_name}{!item.is_active && ' (inactive)'}
              </label>
            ))}
          </fieldset>

          <div className="class-actions">
            <button className="class-btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save Lecturer'}
            </button>
            <button className="class-btn" type="button" disabled={busy} onClick={() => openForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="class-empty">Loading lecturers...</p>
      ) : lecturers.length === 0 ? (
        !error && <p className="class-empty">No lecturers yet. Once a lecturer registers through Join Now, add them here.</p>
      ) : (
        <div className="class-table-wrap">
          <table className="class-table">
            <thead>
              <tr><th>Name</th><th>Staff ID</th><th>Classes</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {lecturers.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.full_name}</strong></td>
                  <td>{item.user_id_number || '–'}</td>
                  <td>{classNames(item) || 'Not assigned'}</td>
                  <td>
                    <div className="class-actions">
                      <button
                        className="class-btn"
                        disabled={busy}
                        aria-label={`Edit ${item.full_name}`}
                        onClick={() => openForm({
                          isNew: false,
                          id: item.id,
                          full_name: item.full_name,
                          user_id_number: item.user_id_number ?? '',
                          class_ids: item.lecturer_classes.map((link) => link.class_id),
                        })}
                      >
                        Edit
                      </button>
                      <button
                        className="class-btn danger"
                        disabled={busy || form !== null}
                        aria-label={`Remove ${item.full_name}`}
                        onClick={() => handleRemove(item)}
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
