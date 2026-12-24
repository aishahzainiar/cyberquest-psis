import { Fragment, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { chosenClass, fetchStudentClasses, openClass } from './lib/myClass'
import './ManageClasses.css'
import './MyClasses.css'

// The pages where the work of a student is saved in a class.
const SAVED = /^\/student\/(class|topics|quiz|survey|missions|quiz-games|labs|simulators|games|tests|boss)(\/|$)/

// A student with more than one open class, such as a repeater, chooses the class before the work starts,
// and sees its name on every page. With one open class there is nothing to choose.
export default function ClassGate({ children }) {
  const { pathname } = useLocation()
  const saved = SAVED.test(pathname)
  const [loaded, setLoaded] = useState(null)
  const [changing, setChanging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Read again on every page: a class can close, or be changed in another tab.
  useEffect(() => {
    if (!saved) return undefined
    let mounted = true
    fetchStudentClasses().then(({ data }) => { if (mounted) setLoaded({ classes: data ?? [], pathname }) })
    return () => { mounted = false }
  }, [saved, pathname])

  if (!saved) return children
  // Nothing may start before the class is known.
  if (loaded?.pathname !== pathname) return <p>Loading your class...</p>
  const open = loaded.classes.filter((item) => item.status === 'open')
  if (open.length < 2) return children

  const current = open.find((item) => item.current && item.id === chosenClass())
  if (current && !changing) {
    return (
      <>
        <div className="class-now">
          <span>🏫 Class: <strong translate="no">{current.full_name}</strong></span>
          <button type="button" className="class-btn" onClick={() => setChanging(true)}>Change Class</button>
        </div>
        <Fragment key={current.id}>{children}</Fragment>
      </>
    )
  }

  async function choose(id) {
    setBusy(true)
    setError('')
    const { error: openError } = await openClass(id)
    if (openError) setError(openError)
    else {
      setLoaded({ pathname, classes: loaded.classes.map((item) => ({ ...item, current: item.id === id })) })
      setChanging(false)
    }
    setBusy(false)
  }

  return (
    <section className="class-choose">
      <h1>Which class is this for? 🏫</h1>
      <p>You are in more than one class. Your results, dates and times are saved in the class that you choose.</p>
      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-cards">
        {open.map((item) => (
          <button type="button" key={item.id} disabled={busy} onClick={() => choose(item.id)}>
            <strong translate="no">{item.full_name}</strong>
            {item.lecturers.length > 0 && <small translate="no">👩‍🏫 {item.lecturers.join(', ')}</small>}
          </button>
        ))}
      </div>
    </section>
  )
}
