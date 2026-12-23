import { useEffect, useState } from 'react'
import { dueText } from './classThemes'
import { ask } from './lang'
import { callInbox, inboxError } from './lib/inbox'

const AUDIENCE = { students: 'All students', lecturers: 'All lecturers', everyone: 'Everyone' }

// What a lecturer or an admin sent, and how many people have read it.
export default function SentMessages() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    callInbox('my_sent_messages').then(({ data, error: loadError }) => {
      if (!mounted) return
      if (loadError) setError(inboxError(loadError))
      setItems(data ?? [])
    })
    return () => { mounted = false }
  }, [])

  async function takeBack(id) {
    if (!ask('Take this message back? It disappears from every inbox.')) return
    const { error: deleteError } = await callInbox('delete_message', { p_id: id })
    if (deleteError) setError(inboxError(deleteError))
    else setItems((old) => old.filter((item) => item.id !== id))
  }

  if (error) return <div className="class-message error" role="alert">{error}</div>
  if (!items) return <p>Loading your messages...</p>
  if (items.length === 0) return <p className="inbox-empty"><span aria-hidden="true">✉️</span>You have not sent anything yet.</p>
  return (
    <ul className="inbox">
      {items.map((item) => (
        <li key={item.id} className="inbox-sent">
          <span className="inbox-title">
            <em>{item.due ? 'Task' : 'Message'}</em>
            <strong translate="no">{item.title}</strong>
            <small>{item.audience === 'classes' ? <span translate="no">{item.classes.join(', ')}</span> : AUDIENCE[item.audience]}<span aria-hidden="true"> · </span><span>{dueText(item.at)}</span></small>
          </span>
          {item.due && <p className="inbox-due">⏰ Due {dueText(item.due)}</p>}
          {item.text && <p className="inbox-words" translate="no">{item.text}</p>}
          <div className="class-actions">
            <strong className="inbox-readers">👀 Read by {item.readers} of {item.people}</strong>
            <button type="button" className="class-btn" onClick={() => takeBack(item.id)}>↩ Take Back</button>
          </div>
        </li>
      ))}
    </ul>
  )
}
