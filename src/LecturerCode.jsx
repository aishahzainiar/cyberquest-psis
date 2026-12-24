import { useEffect, useState } from 'react'
import { lecturerSpace } from './lib/rpc'
import { ask } from './lang'
import ClassCode from './ClassCode'
import './MyClasses.css'

// The admin gives this code to lecturers, so that they can register themselves.
export default function LecturerCode() {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    lecturerSpace('get_lecturer_code').then(({ data, error: loadError }) => {
      if (!mounted) return
      setCode(data ?? '')
      setError(loadError)
    })
    return () => { mounted = false }
  }, [])

  async function renew() {
    if (!ask('Make a new code? The old code stops working. Lecturers who registered already stay.')) return
    const { data, error: newError } = await lecturerSpace('get_lecturer_code', { p_new: true })
    setError(newError)
    if (data) setCode(data)
  }

  return (
    <section className="class-form">
      <h2>Lecturers can register themselves</h2>
      <p>Give this code to your lecturers only. They choose Lecturer on the Join Now page and type it there.</p>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {code && <><ClassCode code={code} label="Lecturer code" /><button type="button" className="class-btn" onClick={renew}>New Code</button></>}
    </section>
  )
}
