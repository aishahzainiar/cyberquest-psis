import { Link } from 'react-router-dom'
import { bossOf } from './bosses'
import { useBoss } from './lib/boss'
import BossFigure from './BossFigure'
import BossHealth from './BossHealth'
import './Boss.css'

// The boss of this week, on the page of the class. It shows nothing when there is no boss.
export default function BossCard() {
  const { boss } = useBoss()
  if (!boss?.health) return null
  const who = bossOf(boss.week)
  return (
    <Link className={`boss-card ${boss.won_at ? 'won' : ''}`} to="/student/boss">
      <BossFigure boss={who} beaten={boss.won_at} />
      <div>
        <small>⚔️ CLASS BOSS OF THE WEEK</small>
        <strong>{who.name}</strong>
        {boss.won_at ? <p>🏆 Defeated! Your class did it.</p> : <BossHealth boss={boss} />}
      </div>
      <span className="boss-go">{boss.won_at ? 'See the victory →' : 'Fight together →'}</span>
    </Link>
  )
}
