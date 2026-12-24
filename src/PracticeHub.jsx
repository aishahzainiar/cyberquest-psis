import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import ChapterDoors, { ChapterTile } from './ChapterDoors'
import { practiceError, STYLES } from './lib/practice'
import { MODES } from './simTools'
import './App.css'
import './Student.css'
import './Practice.css'

const LOOKS = {
  easy: { picture: '🌟', color: 'mint', tagline: 'Warm up with the basics.' },
  intermediate: { picture: '⚡', color: 'yellow', tagline: 'Ready for more? Speed up!' },
  hard: { picture: '🔥', color: 'pink', tagline: 'Only for real Cyber Heroes!' },
}
const isDone = (level) => level.total > 0 && level.solved === level.total

function progress(levels) {
  const sum = (name) => levels.reduce((all, level) => all + level[name], 0)
  return { text: `${sum('solved')} of ${sum('total')} questions`, part: sum('solved') / sum('total') }
}

export default function PracticeHub() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    supabase.rpc('practice_overview').then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [])

  const rows = data?.data ?? []
  const levels = MODES.flatMap((mode) => rows.filter((row) => row.level === mode.id).map((row) => (
    { ...row, ...LOOKS[mode.id], id: `${row.topic_number}-${mode.id}`, title: mode.name, subtopic: `${row.topic_number}.0` }
  )))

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
      {data?.data && levels.length === 0 && <p>Quiz Games are coming soon.</p>}

      {levels.length > 0 && (
        <ChapterDoors place="quiz-games" items={levels} status={progress}>
          {(level) => {
            const done = isDone(level)
            return (
              <ChapterTile
                key={level.id} {...level} to={`/student/quiz-games/${level.topic_number}/${level.level}`} subtopic={null}
                done={done} part={level.solved / level.total} facts={[`${level.solved} of ${level.total} questions`]}
                action={done ? 'Play Again →' : level.solved > 0 ? 'Continue →' : 'Play Now →'}
              />
            )
          }}
        </ChapterDoors>
      )}
    </>
  )
}
