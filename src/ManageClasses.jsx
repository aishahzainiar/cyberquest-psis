import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './ManageClasses.css'
import { ask } from './lang'

const EMPTY_FORM = { id: null, class_name: '', description: '', is_active: true }

// Every table here is ON DELETE CASCADE from classes, so deleting a class
// that still has rows in any of them would silently destroy student records.
const LINKED_TABLES = {
  student_enrolments: 'student enrolments',
  lecturer_classes: 'lecturer assignments',
  quiz_attempts: 'quiz attempts',
  assessment_results: 'assessment results',
  learning_activity_logs: 'activity logs',
  xp_transactions: 'XP records',
  usability_feedback: 'feedback',
  class_reports: 'class reports',
}

function fetchClasses() {
  return supabase
    .from('classes')
    .select('id, class_name, description, is_active, student_enrolments(count), lecturer_classes(count)')
    .order('class_name')
}

async function findLinkedRecords(classId) {
  const results = await Promise.all(
    Object.entries(LINKED_TABLES).map(async ([table, label]) => {
      const { data, error } = await supabase
        .from(table)
        .select('id')
        .eq('class_id', classId)
        .limit(1)
      if (error) throw error
      return data.length > 0 ? label : null
    })
  )
  return results.filter(Boolean)
}

export default function ManageClasses() {
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function showClasses({ data, error: loadError }) {
    if (loadError) setError(`Could not load classes: ${loadError.message}`)
    else setClasses(data)
    setLoading(false)
  }

  useEffect(() => {
    let mounted = true
    fetchClasses().then((result) => {
      if (mounted) showClasses(result)
    })
    return () => { mounted = false }
  }, [])

  function openForm(values) {
    setError('')
    setNotice('')
    setForm(values)
  }

  // Runs one change at a time, then reloads the list.
  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const message = await action()
      if (message) {
        setNotice(message)
        showClasses(await fetchClasses())
      }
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
        class_name: form.class_name.trim(),
        description: form.description.trim() || null,
        is_active: form.is_active,
      }
      if (!values.class_name) throw new Error('Please enter a class name.')

      const duplicate = classes.some((item) =>
        item.id !== form.id &&
        item.class_name.toLowerCase() === values.class_name.toLowerCase()
      )
      if (duplicate) throw new Error(`Class "${values.class_name}" already exists.`)

      const query = form.id
        ? supabase.from('classes').update(values).eq('id', form.id)
        : supabase.from('classes').insert(values)
      const { error: saveError } = await query.select('id').single()

      if (saveError?.code === '23505') {
        throw new Error(`Class "${values.class_name}" already exists.`)
      }
      if (saveError) throw saveError

      setForm(null)
      return `Class "${values.class_name}" ${form.id ? 'updated' : 'added'}.`
    })
  }

  function handleDelete(item) {
    run(async () => {
      const linked = await findLinkedRecords(item.id)
      if (linked.length > 0) {
        throw new Error(
          `"${item.class_name}" cannot be deleted because it still has ${linked.join(', ')}. Edit the class and set it to inactive instead.`
        )
      }
      if (!ask(`Delete class "${item.class_name}"? This cannot be undone.`)) return null

      const { error: deleteError } = await supabase
        .from('classes')
        .delete()
        .eq('id', item.id)
        .select('id')
        .single()
      if (deleteError) throw deleteError

      return `Class "${item.class_name}" deleted.`
    })
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">PLATFORM MANAGEMENT</span>
          <h1>Manage Classes</h1>
          <p>Add, update and organise CYBERQUEST classes.</p>
        </div>
        {!form && (
          <button className="class-btn primary" disabled={busy} onClick={() => openForm(EMPTY_FORM)}>
            + Add Class
          </button>
        )}
      </header>

      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}

      {form && (
        <form className="class-form" onSubmit={handleSave}>
          <h2>{form.id ? 'Edit Class' : 'Add Class'}</h2>

          <label htmlFor="class-name">Class Name</label>
          <input
            id="class-name"
            placeholder="e.g. DIT2A"
            value={form.class_name}
            onChange={(e) => setForm({ ...form, class_name: e.target.value })}
            autoFocus
            required
          />

          <label htmlFor="class-description">Description (optional)</label>
          <textarea
            id="class-description"
            rows="3"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <label className="class-check">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Active class
          </label>

          <div className="class-actions">
            <button className="class-btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save Class'}
            </button>
            <button className="class-btn" type="button" disabled={busy} onClick={() => openForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="class-empty">Loading classes...</p>
      ) : classes.length === 0 ? (
        !error && <p className="class-empty">No classes yet. Add your first class to get started.</p>
      ) : (
        <div className="class-table-wrap">
          <table className="class-table">
            <thead>
              <tr>
                <th>Class</th>
                <th>Students</th>
                <th>Lecturers</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.class_name}</strong>
                    {item.description && <small>{item.description}</small>}
                  </td>
                  <td>{item.student_enrolments[0]?.count ?? 0}</td>
                  <td>{item.lecturer_classes[0]?.count ?? 0}</td>
                  <td>
                    <span className={`class-status ${item.is_active ? 'active' : ''}`}>
                      {item.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="class-actions">
                      <button
                        className="class-btn"
                        disabled={busy}
                        aria-label={`Edit ${item.class_name}`}
                        onClick={() => openForm({
                          id: item.id,
                          class_name: item.class_name,
                          description: item.description ?? '',
                          is_active: Boolean(item.is_active),
                        })}
                      >
                        Edit
                      </button>
                      <button
                        className="class-btn danger"
                        disabled={busy || form !== null}
                        aria-label={`Delete ${item.class_name}`}
                        onClick={() => handleDelete(item)}
                      >
                        Delete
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
