import './Profile.css'

export default function UnreadCount({ count }) {
  return <span className="unread-count"><span aria-hidden="true">{count > 99 ? '99+' : count}</span><span className="sr-only">{count} not read</span></span>
}
