import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { dueText } from './classThemes'
import { ask } from './lang'
import { callInbox, describe, inboxError } from './lib/inbox'
import MessageForm from './MessageForm'
import ProfileTabs from './ProfileTabs'
import SentMessages from './SentMessages'
import './ManageClasses.css'
import './Inbox.css'

const FILTERS = [
  ['all', 'All', () => true],
  ['unread', 'Not read', (item) => !item.read],
  ['tasks', 'Tasks', (item) => item.kind === 'homework' || Boolean(item.message?.due)],
]

function Notification({ item, open, onOpen, onDelete }) {
  const { profile } = useOutletContext()
  const { icon, tag, title, name, text, words, due, from, people, link, action } = describe(item, profile.role)

  return (
    <li className={item.read ? '' : 'unread'}>
      <button type="button" className="inbox-head" aria-expanded={open} onClick={onOpen}>
        <span className="inbox-icon" aria-hidden="true">{icon}</span>
        <span className="inbox-title">
          {tag && <em>{tag}</em>}
          <strong translate={name ? 'no' : undefined}>{name ?? title}</strong>
          <small>{from && `From ${from} · `}{dueText(item.at)}</small>
        </span>
        {!item.read && <span className="inbox-new">New</span>}
      </button>
      {open && (
        <div className="inbox-body">
          {due && <p className={`inbox-due ${new Date(due) < new Date() ? 'late' : ''}`}>⏰ Due {dueText(due)}</p>}
          {words && <p className="inbox-words" translate="no">{words}</p>}
          {text && <p>{text}</p>}
          {people?.length > 0 && <ul>{people.map((person, i) => <li key={i} translate="no">{person.name}{person.number && ` · ${person.number}`}</li>)}</ul>}
          <div className="class-actions">
            {link && <Link className="class-btn primary" to={link}>{action} →</Link>}
            <button type="button" className="class-btn" onClick={onDelete}>🗑️ Delete</button>
          </div>
        </div>
      )}
    </li>
  )
}

export default function Inbox() {
  const { profile } = useOutletContext()
  const canSend = profile.role !== 'student'
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(null)
  const [writing, setWriting] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let mounted = true
    callInbox('my_inbox').then(({ data, error: loadError }) => {
      if (!mounted) return
      if (loadError) setError(inboxError(loadError))
      setItems(data ?? [])
    })
    return () => { mounted = false }
  }, [profile.id])

  // ids: null for all of them
  async function read(ids) {
    setItems((old) => old.map((item) => (!ids || ids.includes(item.id) ? { ...item, read: true } : item)))
    const { error: readError } = await callInbox('read_notifications', { p_ids: ids })
    if (readError) setError(inboxError(readError))
  }

  function show(item) {
    setOpen(open === item.id ? null : item.id)
    if (!item.read) read([item.id])
  }

  async function remove(ids) {
    const { error: deleteError } = await callInbox('delete_notifications', { p_ids: ids })
    if (deleteError) setError(inboxError(deleteError))
    else setItems((old) => old.filter((item) => !ids.includes(item.id)))
  }

  const unread = items?.filter((item) => !item.read).length ?? 0
  const seen = items?.filter((item) => item.read) ?? []
  const shown = items?.filter(FILTERS.find(([id]) => id === filter)?.[2] ?? (() => true)) ?? []

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">MY ACCOUNT</span>
          <h1>Inbox 🔔</h1>
          <p>{canSend ? 'News about your users and classes. You can also send tasks and messages.' : 'Tasks from your lecturer, homework, badges and news.'}</p>
        </div>
      </header>
      <ProfileTabs />
      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}

      {canSend && !error && (writing
        ? <MessageForm profile={profile} onCancel={() => setWriting(false)} onSent={(count) => { setWriting(false); setFilter('sent'); setNotice(count === 1 ? 'Sent to 1 person.' : `Sent to ${count} people.`) }} />
        : <button type="button" className="class-btn primary inbox-write" onClick={() => { setWriting(true); setNotice('') }}>✉️ Send a Task or Message</button>)}

      <div className="inbox-bar">
        {[...FILTERS, ...(canSend ? [['sent', 'Sent']] : [])].map(([id, name]) => (
          <button type="button" key={id} className="class-btn" aria-pressed={filter === id} onClick={() => { setFilter(id); setNotice('') }}>{name}{id === 'unread' && unread > 0 && ` (${unread})`}</button>
        ))}
        {filter !== 'sent' && unread > 0 && <button type="button" className="class-btn inbox-right" onClick={() => read(null)}>✓ Mark All as Read</button>}
        {filter !== 'sent' && unread === 0 && seen.length > 0 && <button type="button" className="class-btn inbox-right" onClick={() => { if (ask('Delete everything that you have read?')) remove(seen.map(({ id }) => id)) }}>🗑️ Delete All Read</button>}
      </div>

      {filter === 'sent' ? <SentMessages /> : (
        <>
          {!items && <p>Loading your inbox...</p>}
          {items && !error && shown.length === 0 && <p className="inbox-empty"><span aria-hidden="true">📭</span>{filter === 'all' ? 'Your inbox is empty. News will arrive here.' : 'Nothing here.'}</p>}
          <ul className="inbox">
            {shown.map((item) => <Notification key={item.id} item={item} open={open === item.id} onOpen={() => show(item)} onDelete={() => remove([item.id])} />)}
          </ul>
        </>
      )}
    </>
  )
}
