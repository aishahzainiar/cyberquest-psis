import Hero3D from './Hero3D'
import { topicCard } from './topicCards'
import './HeroSays.css'

const WAVE = { name: 'wave' }

// A message from the hero of a topic. Shows the hero's own cheer by default.
export default function HeroSays({ topicNumber, children }) {
  const hero = topicCard(topicNumber)?.hero
  if (!hero) return children ? <p>{children}</p> : null

  return (
    <div className="hero-says">
      <Hero3D number={topicNumber} mood={WAVE} />
      <div>
        <strong>{hero.name}, {hero.role}</strong>
        <p>{children ?? hero.cheer}</p>
      </div>
    </div>
  )
}
