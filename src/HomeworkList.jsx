import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { pictureUrl } from './noteArt'
import { dueText, themeOf } from './classThemes'
import './Homework.css'

// The homework games of a student. Shows nothing when there is no homework.
export default function HomeworkList() {
  const navigate = useNavigate()
  const [homework, setHomework] = useState([])
  const [starting, setStarting] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase.rpc('my_homework').then(({ data }) => { if (mounted && data) setHomework(data) })
    return () => { mounted = false }
  }, [])

  async function open(item) {
    if (!item.started) {
      setStarting(item.id)
      setError('')
      const { error: startError } = await supabase.rpc('start_homework', { p_room: item.id })
      setStarting(null)
      if (startError) {
        setError(startError.message)
        return
      }
    }
    navigate(`/student/join/${item.id}`)
  }

  if (homework.length === 0) return null
  return (
    <section className="homework">
      <h2 className="admin-section-title">📝 Homework Games</h2>
      {error && <div className="student-error" role="alert">{error}</div>}
      <ul>
        {homework.map((item) => {
          const done = item.solved === item.question_count
          return (
            <li key={item.id} className={`room-${item.theme}`}>
              <img src={pictureUrl(themeOf(item.theme).picture)} alt="" />
              <div>
                <strong>{item.title}</strong>
                <span>{item.open ? `Due ${dueText(item.due)}` : 'Closed'} · {item.solved} of {item.question_count} solved{done && ' ✅'}</span>
              </div>
              <button className={done || !item.open ? 'class-btn' : 'primary-btn'} disabled={starting !== null} onClick={() => open(item)}>
                {done || !item.open ? 'View Result' : item.started ? 'Continue →' : 'Start →'}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
