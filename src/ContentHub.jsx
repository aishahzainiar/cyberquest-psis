import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { ALL_GAMES, contentError, fetchItems, TEST_SETS, TOOLS } from './lib/content'
import { pictureUrl } from './noteArt'
import './ManageClasses.css'
import './Content.css'

function Card({ to, picture, title, parts }) {
  const sum = (key) => parts.reduce((total, part) => total + part[key], 0)
  const [total, verified, hidden] = [sum('total'), sum('verified'), sum('hidden')]
  return (
    <Link className={`content-card ${total > 0 && verified === total ? 'done' : ''}`} to={to}>
      <img src={pictureUrl(picture)} alt="" />
      <span>
        <strong>{title}</strong>
        <small>{total === 0 ? 'Empty' : verified === total ? '✓ All verified' : `${verified} of ${total} verified`}{hidden > 0 && ` · ${hidden} hidden`}</small>
        <i><b style={{ width: `${total ? (verified / total) * 100 : 0}%` }}></b></i>
      </span>
    </Link>
  )
}

export default function ContentHub() {
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    Promise.all([supabase.rpc('content_overview'), fetchItems('topic')]).then(([overview, topics]) => {
      if (mounted) setData({ error: overview.error || topics.error, parts: overview.data, topics: topics.items })
    })
    return () => { mounted = false }
  }, [])

  const partsOf = (kind, parent) => data.parts.filter((part) => part.kind === kind && (parent === undefined || part.parent === parent))
  const has = (kind) => data.parts.some((part) => part.kind === kind)
  const sum = (key) => data.parts.reduce((total, part) => total + part[key], 0)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">ADMIN PORTAL</span>
          <h1>Content Manager 🗂️</h1>
          <p>View, add, edit, hide, delete and verify everything that students learn and play.</p>
        </div>
      </header>

      {!data && <p className="class-empty">Loading the content...</p>}
      {data?.error && <div className="class-message error" role="alert">{contentError(data.error)}</div>}

      {data && !data.error && (
        <>
          <p className="content-total" role="status"><strong>{sum('verified')} of {sum('total')}</strong> items are verified. An item needs a new check after every edit.</p>

          <div className="content-heading">
            <h2 className="admin-section-title">🗺️ Learning Path</h2>
            <Link className="class-btn" to="/admin/content/topic">Manage Chapters</Link>
          </div>
          <div className="content-cards">
            {data.topics.map((topic) => (
              <Card
                key={topic._id} to={`/admin/content/topic/${topic._id}`} picture="📘" title={`${topic.topic_number}. ${topic.title}`}
                parts={['topic', 'note', 'pop', 'mission', 'question', 'practice'].flatMap((kind) => partsOf(kind, topic._id))}
              />
            ))}
          </div>

          <h2 className="admin-section-title">🏆 Test Zone</h2>
          <div className="content-cards">
            {TEST_SETS.map((set) => (
              <Card key={set.id} to={`/admin/content/test_question/${set.id}`} picture={set.picture} title={set.title} parts={partsOf('test_question', set.id)} />
            ))}
          </div>

          <h2 className="admin-section-title">🎮 Cyber Games</h2>
          <div className="content-cards">
            {ALL_GAMES.map((game) => (
              <Card
                key={game.id} to={game.id === 'summit' ? '/admin/content/summit' : `/admin/content/level/${game.id}`} picture={game.picture} title={game.title}
                parts={game.id === 'summit' ? partsOf('summit') : partsOf('level', game.id)}
              />
            ))}
            <Card to="/admin/content/class_game" picture="👩‍🏫" title="Class Games by Lecturers" parts={partsOf('class_game')} />
          </div>

          <h2 className="admin-section-title">🧪 Labs and Simulators</h2>
          <div className="content-cards">
            <Card to="/admin/content/lab" picture="🧪" title="Cyber Labs" parts={partsOf('lab')} />
            {TOOLS.map((tool) => (
              <Card key={tool.id} to={`/admin/content/sim?find=${encodeURIComponent(tool.name)}`} picture={tool.picture} title={`Simulator: ${tool.name}`} parts={partsOf('sim', tool.id)} />
            ))}
          </div>
          {!(has('level') && has('lab') && has('sim')) && <p className="class-empty">An empty card means that its SQL file has not been run yet.</p>}
        </>
      )}
    </>
  )
}
