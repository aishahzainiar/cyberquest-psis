import { Link } from 'react-router-dom'
import { useGifts } from './lib/gifts'
import { pictureUrl } from './noteArt'
import './Gifts.css'

// Today's missions, the streak and the closed chests on the dashboard of a student. Nothing without the database part.
export default function DailyCard() {
  const { gifts } = useGifts()
  if (!gifts || gifts.staff || !gifts.has_class) return null
  const done = gifts.goals.filter((goal) => goal.done >= goal.needed).length
  const closed = gifts.chests.filter((chest) => !chest.opened_at).length
  return (
    <section className="daily-card">
      <Link to="/student/daily">
        <img src={pictureUrl('🎯')} alt="" />
        <span><strong>Daily Missions</strong><small>{done} of 3 done today</small></span>
      </Link>
      <Link to="/student/daily">
        <img className={gifts.week.at(-1).done ? '' : 'cold'} src={pictureUrl('🔥')} alt="" />
        <span><strong>{`${gifts.streak}-day streak`}</strong><small>{gifts.week.at(-1).done ? 'Your streak is safe today.' : 'Finish one mission today.'}</small></span>
      </Link>
      <Link to="/student/chests" className={closed > 0 ? 'ready' : ''}>
        <img src={pictureUrl('🎁')} alt="" />
        <span><strong>Mystery Chest</strong><small>{closed === 0 ? 'Finish a chapter to get one' : closed === 1 ? '1 chest to open!' : `${closed} chests to open!`}</small></span>
      </Link>
    </section>
  )
}
