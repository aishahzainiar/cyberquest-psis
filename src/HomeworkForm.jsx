import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { boxTime, fetchMyClasses } from './lib/classes'
import ClassCheckboxes from './ClassCheckboxes'

function nextWeek() {
  const date = new Date()
  date.setDate(date.getDate() + 7)
  date.setHours(23, 59, 0, 0)
  return boxTime(date)
}

export default function HomeworkForm({ profile, game, onDone, onCancel }) {
  const [classes, setClasses] = useState(null)
  const [chosen, setChosen] = useState([])
  const [due, setDue] = useState(nextWeek)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
    if (chosen.length === 0) {
      setError('Please choose at least one class.')
      return
    }
    setBusy(true)
    setError('')
    const names = []
    const problems = []
    for (const item of classes.filter(({ id }) => chosen.includes(id))) {
      const { error: assignError } = await supabase.rpc('assign_homework', {
        p_game: game.id, p_class: item.id, p_due: new Date(due).toISOString(),
      })
      if (!assignError) names.push(item.class_name)
      else problems.push(assignError.code === 'PGRST202'
        ? 'Homework is not in the database yet. Run the newest supabase/class_games.sql first.'
        : `${item.class_name}: ${assignError.message}`)
    }
    setBusy(false)
    if (names.length > 0) onDone(`"${game.title}" is now homework for ${names.join(', ')}.`, problems.join(' '))
    else setError(problems.join(' '))
  }

  return (
    <form className="class-form" onSubmit={submit}>
      <h2>📝 Homework: {game.title}</h2>
      {!classes && <p className="class-empty">Loading your classes...</p>}
      {classes?.length === 0 && !error && <p className="class-empty">You have no classes yet. Ask your administrator to assign your classes.</p>}
      {classes?.length > 0 && <ClassCheckboxes classes={classes} selected={chosen} onChange={(ids) => { setChosen(ids); setError('') }} />}
      <label htmlFor="homework-due">Due date and time</label>
      <input id="homework-due" type="datetime-local" required value={due} onChange={(e) => { setDue(e.target.value); setError('') }} />
      <p className="class-hint">Students play alone, at any time before this. Every question comes back until it is right.</p>
      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-actions">
        <button className="class-btn primary" type="submit" disabled={busy || !classes?.length}>{busy ? 'Giving...' : 'Give Homework'}</button>
        <button className="class-btn" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
