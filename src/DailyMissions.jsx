import { Link } from 'react-router-dom'
import { dateLocale } from './lang'
import { useGifts } from './lib/gifts'
import { pictureUrl } from './noteArt'
import DailyGoals from './DailyGoals'
import './ManageClasses.css'
import './HeroShop.css'
import './Gifts.css'

const dayName = (day) => new Date(`${day}T12:00:00`).toLocaleDateString(dateLocale('en-GB'), { weekday: 'short' })

export default function DailyMissions() {
  const { gifts, error } = useGifts()
  const done = gifts?.goals.filter((goal) => goal.done >= goal.needed).length
  const closed = gifts?.chests.filter((chest) => !chest.opened_at).length
  const toChest = gifts && 7 - (gifts.streak % 7)

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">HERO ZONE</span>
          <h1>Daily Missions 🎯</h1>
          <p>Three small missions every day. Earn coins, and keep your streak alive!</p>
        </div>
      </header>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {!gifts && !error && <p>Loading your missions...</p>}
      {gifts && (
        <>
          {gifts.staff && <div className="class-message success">These are the missions of your students today. Lecturers and admins do not earn coins.</div>}
          {!gifts.has_class && <div className="class-message error">Join a class first. Your work counts when you have an open class. <Link to="/student">My Dashboard →</Link></div>}
          {!gifts.staff && (
            <section className="streak">
              <img className={gifts.week.at(-1).done ? '' : 'cold'} src={pictureUrl('🔥')} alt="" />
              <div className="streak-words">
                <h2>{`${gifts.streak}-day streak`}</h2>
                <p>{gifts.streak > 0 && !gifts.week.at(-1).done ? 'Finish one mission today to keep your streak!' : toChest === 1 ? 'One more day to a Mystery Chest!' : `${toChest} more days to a Mystery Chest!`}</p>
                <small>Best streak: {gifts.best}</small>
              </div>
              <ol className="streak-week" aria-label="The last seven days">
                {gifts.week.map(({ day, done: active }) => (
                  <li key={day} className={active ? 'on' : ''}><span aria-label={active ? 'Done!' : 'No mission'}>{active ? '🔥' : '·'}</span><small translate="no">{dayName(day)}</small></li>
                ))}
              </ol>
            </section>
          )}
          <h2 className="admin-section-title">Missions of today</h2>
          <DailyGoals goals={gifts.goals} />
          <p className={`daily-bonus ${done === 3 ? 'done' : ''}`}><img className="coin" src={pictureUrl('🪙')} alt="" />{done === 3 ? 'All three done! You got 20 coins more. See you tomorrow!' : 'Finish all three to get 20 coins more.'}</p>
          <p className="daily-note">New missions come every day at midnight. One mission a day is enough for your streak.</p>
          {closed > 0 && <p><Link className="class-btn primary daily-chests" to="/student/chests">🎁 {closed === 1 ? '1 chest is waiting for you' : `${closed} chests are waiting for you`} →</Link></p>}
        </>
      )}
    </>
  )
}
