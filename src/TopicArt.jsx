import { useEffect, useState } from 'react'
import Hero3D from './Hero3D'
import { playSound } from './lib/sound'
import { TEST_ZONE, topicCard } from './topicCards'

const MOODS = ['wave', 'talk', 'power']

// The coloured top of a topic card, with the hero of that topic. Tap the hero for a hello, a tip and a power.
export default function TopicArt({ number }) {
  const card = topicCard(number)
  const [taps, setTaps] = useState({ count: 0, mood: undefined, say: null })

  useEffect(() => {
    if (!taps.say) return undefined
    const timer = setTimeout(() => setTaps((old) => ({ ...old, say: null, mood: { name: 'idle' } })), 3400)
    return () => clearTimeout(timer)
  }, [taps.count, taps.say])

  function wake() {
    const turn = taps.count % MOODS.length
    playSound(turn === 2 ? 'shield' : 'open')
    setTaps({ count: taps.count + 1, mood: { name: MOODS[turn] }, say: card.hero.lines[turn] })
  }

  return (
    <div className={`topic-art ${card?.color ?? 'purple'}`}>
      {card && (
        <button type="button" className="topic-wake" aria-label={`Say hi to ${card.hero.name}`} onClick={wake}>
          <Hero3D number={number} mood={taps.mood} view="bust" className={taps.say ? 'is-aside' : ''} />
        </button>
      )}
      <span className="topic-number">{number === TEST_ZONE ? 'TESTS' : `CHAPTER ${number}`}</span>
      {!taps.say && <span className="topic-icon">{card?.icon ?? '📘'}</span>}
      {taps.say && <span className="topic-say" role="status">{taps.say}</span>}
      {card && <span className="topic-hero-name">with {card.hero.name}</span>}
    </div>
  )
}
