import { useOutletContext } from 'react-router-dom'
import ChapterDoors, { ChapterTile } from './ChapterDoors'
import { SCENES } from './scenes/list'
import { chapterOf } from './syllabus'
import { topicCard } from './topicCards'
import './App.css'
import './Student.css'

export default function SceneHub() {
  const { profile } = useOutletContext()

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>3D Simulations 🎬</h1>
          <p>Sit back and watch! Press Next and see how each situation really happens, step by step.</p>
        </div>
      </header>

      <ChapterDoors place="scenes" items={SCENES} status={(scenes) => ({ text: `${scenes.length} simulations` })}>
        {(scene) => (
          <ChapterTile key={scene.id} {...scene} to={scene.path} color={topicCard(chapterOf(scene.subtopic)).color} action="Watch in 3D →" />
        )}
      </ChapterDoors>
    </>
  )
}
