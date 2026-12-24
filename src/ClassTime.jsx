import { dateLocale } from './lang'
import { passedPart, timeTo } from './lib/myClass'

const show = (time) => new Date(time).toLocaleString(dateLocale('en-GB'), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// When a class opens and closes, and how much time is left. For its lecturer and its students.
export default function ClassTime({ item }) {
  const { status, open_from: from, open_until: until } = item
  return (
    <div className={`class-time ${status}`}>
      <strong>
        {status === 'soon' && `🔜 Opens in ${timeTo(from)}`}
        {status === 'open' && (until ? `⏳ ${timeTo(until)} left` : '🟢 Open')}
        {status === 'closed' && '🔒 Closed'}
        {status === 'ended' && '🔒 Ended by the lecturer'}
      </strong>
      {status === 'open' && from && until && <span className="class-time-bar" aria-hidden="true"><i style={{ width: `${passedPart(from, until)}%` }} /></span>}
      {from && <small>Opens: {show(from)}</small>}
      {until ? <small>Closes: {show(until)}</small> : <small>No closing date</small>}
    </div>
  )
}
