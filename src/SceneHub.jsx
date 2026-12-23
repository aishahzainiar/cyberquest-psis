import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import ChapterGroups from './ChapterGroups'
import { pictureUrl } from './noteArt'
import { SCENES } from './scenes/list'
import { chapterOf, subtopicOf } from './syllabus'
import { topicCard } from './topicCards'
import './App.css'
import './Student.css'
import './Labs.css'

export default function SceneHub() {
  const { profile } = useOutletContext()
  const [params] = useSearchParams()
  // ?chapter=2 shows the simulations of one chapter.
  const chosen = SCENES.filter(({ subtopic }) => String(chapterOf(subtopic)) === params.get('chapter'))

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>3D Simulations 🎬</h1>
          <p>Sit back and watch! Press Next and see how each situation really happens, step by step.</p>
        </div>
      </header>

      <ChapterGroups items={chosen.length > 0 ? chosen : SCENES} className="lab-grid">
        {(scene) => (
          <article className="topic-card" key={scene.id}>
            <div className={`topic-art ${topicCard(Number(scene.subtopic[0])).color}`}>
              <span className="topic-number">{scene.subtopic}</span>
              <img className="topic-hero" src={pictureUrl(scene.picture)} alt="" />
            </div>
            <div className="topic-info">
              <h3>{scene.title}</h3>
              <p className="lab-tagline">{scene.tagline}</p>
              <ul className="lab-facts"><li>{subtopicOf(scene.subtopic).name}</li></ul>
              <Link className="topic-btn" to={scene.path}>Watch in 3D →</Link>
            </div>
          </article>
        )}
      </ChapterGroups>
      {chosen.length > 0 && <Link className="secondary-btn" to="/student/scenes">🎬 See the simulations of all chapters</Link>}
    </>
  )
}
