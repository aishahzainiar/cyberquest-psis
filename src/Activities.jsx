import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { ALL_GAMES } from './games'
import { bySubtopic, chapterOf } from './syllabus'
import { SCENES } from './scenes/list'
import { TOOLS } from './simTools'
import { pictureUrl } from './noteArt'
import './Syllabus.css'

const TOOLS_SUBTOPIC = '3.6'

// Simulations, labs, games and tools that practise one subtopic, or a whole chapter when there is no code.
export default function Activities({ chapter, code }) {
  const [labs, setLabs] = useState([])

  useEffect(() => {
    let mounted = true
    // Without the labs, the games and tools can still be shown.
    supabase.from('cyber_labs').select('id, title, picture, subtopic').order('lab_number').then(({ data }) => { if (mounted) setLabs(data ?? []) })
    return () => { mounted = false }
  }, [])

  const fits = (item) => (code ? item.subtopic === code : chapterOf(item.subtopic) === chapter)
  const items = [
    { subtopic: `${chapter}.0`, path: `/student/quiz-games/${chapter}/easy`, picture: '🧩', kind: 'Quiz Games', title: `Practise chapter ${chapter}` },
    ...[
      ...SCENES.map((scene) => ({ ...scene, kind: '3D Simulation' })),
      ...labs.map((lab) => ({ ...lab, path: `/student/labs/${lab.id}`, kind: 'Cyber Lab' })),
      ...TOOLS.map((tool) => ({ subtopic: TOOLS_SUBTOPIC, path: '/student/simulators', picture: tool.picture, kind: 'Tool Simulator', title: tool.name })),
      ...ALL_GAMES.map((game) => ({ ...game, path: `/student/games/${game.path}`, kind: 'Cyber Game' })),
    ].filter(fits).sort(bySubtopic),
  ]

  return (
    <section className="chapter-group">
      <h2><small>PRACTICE</small> {code ? `Try out ${code}` : `Try out chapter ${chapter}`}</h2>
      <ul className="activity-list">
        {items.map((item) => (
          <li key={item.kind + item.title}>
            <Link to={item.path}>
              <img src={pictureUrl(item.picture)} alt="" />
              <span><small>{item.kind}{!code && !item.subtopic.endsWith('.0') && ` · ${item.subtopic}`}</small><strong>{item.title}</strong></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
