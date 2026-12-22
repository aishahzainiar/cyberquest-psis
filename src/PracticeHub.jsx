import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { practiceError, STYLES } from './lib/practice'
import { MODES } from './simTools'
import { topicCard } from './topicCards'
import { pictureUrl } from './noteArt'
import './App.css'
import './Student.css'
import './Practice.css'

export default function PracticeHub() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    supabase.rpc('practice_overview').then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [])

  const rows = data?.data ?? []
  const topics = [...new Set(rows.map((row) => row.topic_number))]

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Quiz Games 🧩</h1>
          <p>Choose a chapter and a level. Practise as many times as you like!</p>
        </div>
      </header>

      <ul className="practice-styles" aria-label="Question styles">
        {Object.entries(STYLES).map(([id, { name, icon }]) => <li key={id}>{icon} {name}</li>)}
      </ul>

      {!data && <p>Loading the quiz games...</p>}
      {data?.error && <div className="student-error" role="alert">{practiceError(data.error)}</div>}
      {data?.data && topics.length === 0 && <p>Quiz Games are coming soon.</p>}

      {topics.length > 0 && (
        <div className="topic-grid centered practice-topics">
          {topics.map((number) => {
            const levels = rows.filter((row) => row.topic_number === number)
            const { color, hero } = topicCard(number) ?? { color: 'purple', hero: { picture: '🤖' } }
            return (
              <article className="topic-card" key={number}>
                <div className={`topic-art ${color}`}>
                  <span className="topic-number">CHAPTER {number}</span>
                  <img className="topic-hero" src={pictureUrl(hero.picture)} alt="" />
                </div>
                <div className="topic-info">
                  <h3>{levels[0].title}</h3>
                  <ul className="practice-levels">
                    {MODES.map((mode) => {
                      const level = levels.find((row) => row.level === mode.id)
                      if (!level) return null
                      const done = level.solved === level.total
                      return (
                        <li key={mode.id}>
                          <Link className={done ? 'done' : ''} to={`/student/quiz-games/${number}/${mode.id}`}>
                            <span>{mode.icon} {mode.name}</span>
                            <small>{done ? '✓ Done' : `${level.solved} of ${level.total}`}</small>
                            <i><b style={{ width: `${(level.solved / level.total) * 100}%` }}></b></i>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
