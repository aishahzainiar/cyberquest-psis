import { useState } from 'react'
import { Link } from 'react-router-dom'
import Hero3D from './Hero3D'
import { playSound } from './lib/sound'
import { topicCard } from './topicCards'

// The hero on the page of a chapter: says where the student is, and where to go next.
export default function HeroGuide({ chapter }) {
  const hero = topicCard(chapter.topic_number)?.hero
  const [now, setNow] = useState({ mood: { name: 'wave' } })
  const [tip, setTip] = useState(0)
  if (!hero) return null

  const steps = chapter.steps.filter((step) => !step.optional)
  const done = steps.filter((step) => step.done).length
  const status = steps.length === 0 ? `Hi, I am ${hero.name}. This chapter opens soon!`
    : done === 0 ? `Hi, I am ${hero.name}! I will go with you through this chapter. Let us start!`
      : done === steps.length ? hero.cheer
        : `You have finished ${done} of ${steps.length} steps. Keep going, hero!`

  function show(mood, say, sound) {
    playSound(sound)
    setNow({ mood: { name: mood }, say })
  }

  return (
    <section className="buddy" aria-label={`${hero.name}, ${hero.role}`}>
      <button type="button" className="buddy-hero" aria-label={`Say hi to ${hero.name}`} onClick={() => show('happy', undefined, 'open')}>
        <Hero3D number={chapter.topic_number} mood={now.mood} />
      </button>
      <div>
        <div className="buddy-say" role="status">
          <strong>{hero.name}, {hero.role}</strong>
          <p>{now.say ?? status}</p>
        </div>
        <div className="buddy-does">
          {chapter.next && <Link className="is-big" to={chapter.next.path}>{chapter.next.icon} {chapter.next.action}</Link>}
          <button type="button" onClick={() => { setTip(tip + 1); show('talk', hero.lines[tip % 2 ? 0 : 1], 'open') }}>💡 Give me a tip</button>
          <button type="button" onClick={() => show('power', hero.lines[2], 'shield')}>⚡ {hero.power}</button>
        </div>
      </div>
    </section>
  )
}
