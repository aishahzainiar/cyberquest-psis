import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { useAuth } from './context/AuthContext'
import { ask } from './lang'
import './ManageClasses.css'

const GROUPS = [['lecturer', 'Lecturers'], ['student', 'Students']]

// Needs no SQL of its own: only an admin may change the role of a profile.
const fetchPeople = () => supabase
  .from('profiles')
  .select('id, full_name, user_id_number, role')
  .in('role', ['admin', 'lecturer', 'student'])
  .order('full_name')

// Changes nothing when the role is a different one by now.
async function changeRole(person, role) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', person.id)
    .eq('role', person.role)
    .select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('This account has changed. Refresh the page and try again.')
}

// A lecturer who became an admin keeps the classes, and goes back to them.
async function roleBefore(id) {
  const { data, error } = await supabase.from('lecturer_classes').select('class_id').eq('lecturer_id', id).limit(1)
  if (error) throw error
  return data.length > 0 ? 'lecturer' : 'student'
}

export default function ManageAdmins() {
  const { user } = useAuth()
  const [people, setPeople] = useState(null)
  const [chosen, setChosen] = useState(null) // the id in the open form, or null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function showPeople({ data, error: loadError }) {
    if (loadError) setError(`Could not load the admins: ${loadError.message}`)
    setPeople((before) => data ?? before ?? [])
  }

  useEffect(() => {
    let mounted = true
    fetchPeople().then((result) => {
      if (mounted) showPeople(result)
    })
    return () => { mounted = false }
  }, [])

  function openForm(value) {
    setError('')
    setNotice('')
    setChosen(value)
  }

  // An action without a message was cancelled.
  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const message = await action()
      if (message) {
        setChosen(null)
        setNotice(message)
        showPeople(await fetchPeople())
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function handleAdd(e) {
    e.preventDefault()
    const person = people.find(({ id }) => id === chosen)
    if (!person) return
    run(async () => {
      if (!ask(`Make "${person.full_name}" an admin? They can see and change the data of all users.`)) return ''
      await changeRole(person, 'admin')
      return `"${person.full_name}" is now an admin. Ask them to log out and log in again.`
    })
  }

  function handleRemove(person) {
    run(async () => {
      const role = await roleBefore(person.id)
      if (!ask(role === 'lecturer'
        ? `Remove admin access for "${person.full_name}"? The account becomes a lecturer account again.`
        : `Remove admin access for "${person.full_name}"? The account becomes a student account.`)) return ''
      await changeRole(person, role)
      return `"${person.full_name}" is no longer an admin.`
    })
  }

  const admins = people?.filter(({ role }) => role === 'admin') ?? []

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">PLATFORM MANAGEMENT</span>
          <h1>Manage Admins</h1>
          <p>Give a registered user admin access, or take it away.</p>
        </div>
        {chosen === null && (
          <button className="class-btn primary" disabled={busy || !people} onClick={() => openForm('')}>+ Add Admin</button>
        )}
      </header>

      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}

      {chosen !== null && (
        <form className="class-form" onSubmit={handleAdd}>
          <h2>Add Admin</h2>
          <label htmlFor="admin-account">Registered Account</label>
          <select id="admin-account" value={chosen} onChange={(e) => setChosen(e.target.value)} required>
            <option value="">Select an account</option>
            {GROUPS.map(([role, label]) => (
              <optgroup key={role} label={label}>
                {people.filter((item) => item.role === role).map((item) => (
                  <option key={item.id} value={item.id} translate="no">
                    {item.full_name}{item.user_id_number && ` (${item.user_id_number})`}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="class-hint">Not listed? Ask them to register through Join Now first.</p>
          <p className="class-hint">An admin can see and change the data of all users. Choose only people that you trust.</p>
          <div className="class-actions">
            <button className="class-btn primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Make Admin'}</button>
            <button className="class-btn" type="button" disabled={busy} onClick={() => openForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {!people ? <p className="class-empty">Loading admins...</p> : admins.length > 0 && (
        <div className="class-table-wrap">
          <table className="class-table">
            <thead>
              <tr><th>Name</th><th>Staff ID</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {admins.map((item) => (
                <tr key={item.id}>
                  <td><strong translate="no">{item.full_name}</strong></td>
                  <td translate="no">{item.user_id_number || '–'}</td>
                  <td>
                    {item.id === user.id ? 'This is you' : (
                      <button
                        className="class-btn danger"
                        disabled={busy || chosen !== null}
                        aria-label={`Remove ${item.full_name}`}
                        onClick={() => handleRemove(item)}
                      >
                        Remove
                      </button>
                    )}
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
