import { useState } from 'react'
import { lecturerSpace } from './lib/rpc'
import './ManageClasses.css'
import './MyClasses.css'

// On the dashboard of a student. open: this student has no class yet.
export default function JoinClass({ open, onJoined }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState('')

  async function join(event) {
    event.preventDefault()
    setBusy(true)
    const { data, error: joinError } = await lecturerSpace('join_class', { p_code: code })
    setBusy(false)
    setError(joinError)
    if (joinError) return
    setCode('')
    setJoined(data)
    onJoined()
  }

  const form = (
    <form className="join-class" onSubmit={join}>
      <label htmlFor="class-code">Type the class code from your lecturer</label>
      <div className="class-actions">
        <input id="class-code" value={code} onChange={(event) => { setCode(event.target.value.toUpperCase()); setError('') }} placeholder="ABC234" maxLength={9} autoComplete="off" required translate="no" />
        <button type="submit" className="class-btn primary" disabled={busy}>{busy ? 'Joining...' : 'Join Class'}</button>
      </div>
      {error && <div className="class-message error" role="alert">{error}</div>}
    </form>
  )
  return (
    <>
      {joined && <div className="class-message success" role="status">🎉 You joined class {joined}</div>}
      {open
        ? <section className="class-join-card"><h2>Join your class 🏫</h2>{form}</section>
        : <details className="class-join-card"><summary>Join another class 🏫</summary>{form}</details>}
    </>
  )
}
