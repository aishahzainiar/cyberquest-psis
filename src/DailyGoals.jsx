import { Link } from 'react-router-dom'
import { describeGoal } from './lib/gifts'
import { pictureUrl } from './noteArt'

// The three missions of today.
export default function DailyGoals({ goals }) {
  return (
    <ul className="daily-goals">
      {goals.map((goal) => {
        const { picture, text, hint, path } = describeGoal(goal)
        const done = goal.done >= goal.needed
        return (
          <li key={goal.goal} className={done ? 'done' : ''}>
            <img src={pictureUrl(done ? '✅' : picture)} alt="" />
            <div>
              <strong>{text}</strong>
              <p>{hint}</p>
              {goal.needed > 1 && <div className="daily-bar"><span style={{ width: `${(100 * goal.done) / goal.needed}%` }}></span></div>}
              <small>{done ? 'Done!' : `${goal.done} of ${goal.needed}`}</small>
            </div>
            <span className="daily-coins"><img className="coin" src={pictureUrl('🪙')} alt="coins" />+10</span>
            {!done && <Link className="class-btn" to={path}>Go →</Link>}
          </li>
        )
      })}
    </ul>
  )
}
