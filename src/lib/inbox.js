import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from './supabase'
import { playSound } from './sound'
import { bossOf } from '../bosses'

// The inbox is in supabase/notifications.sql. Sent to the window when notifications were read or deleted.
const INBOX_CHANGED = 'cyberquest:inbox'
const EVERY = 60000 // looks again every minute
let last = {} // the last count, to hear when something new arrives

export const inboxError = (error) => (['PGRST202', '42883'].includes(error.code)
  ? 'The inbox is not in the database yet. Run supabase/notifications.sql in Supabase first.'
  : error.message)

// Runs one of the functions of the inbox, and tells the menu when something changed.
export async function callInbox(name, values) {
  const result = await supabase.rpc(name, values)
  if (!result.error && !name.startsWith('my_')) window.dispatchEvent(new Event(INBOX_CHANGED))
  return result
}

// How many notifications this user has not read. Looks again on every page, every minute,
// and when the user comes back to this tab.
export function useUnread(userId) {
  const { pathname } = useLocation()
  const [unread, setUnread] = useState({ userId, count: 0 })

  useEffect(() => {
    if (!userId) return undefined
    let mounted = true
    const look = () => {
      if (document.hidden) return
      supabase.rpc('unread_notifications').then(({ data, error }) => {
        if (!mounted || error) return
        const now = { userId, count: data ?? 0 }
        if (last.userId === userId && now.count > last.count) playSound('inbox', 0.4)
        last = now
        setUnread(now)
      })
    }
    look()
    const timer = setInterval(look, EVERY)
    window.addEventListener(INBOX_CHANGED, look)
    document.addEventListener('visibilitychange', look)
    return () => {
      mounted = false
      clearInterval(timer)
      window.removeEventListener(INBOX_CHANGED, look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [userId, pathname])

  return userId && unread.userId === userId ? unread.count : 0
}

// How a notification looks. role: the role of its reader.
export function describe({ kind, data, message }, role) {
  const people = data.people ?? []
  switch (kind) {
    case 'welcome':
      return { icon: '👋', title: 'Welcome to CYBERQUEST!', text: 'Your account is ready. Join your class with the code from your lecturer, and choose your hero icon in My Profile.', link: '/student', action: 'Start learning' }
    case 'new_users':
      return { icon: '🧑‍🎓', title: people.length === 1 ? '1 new user registered' : `${people.length} new users registered`, text: 'Students join a class with the class code of their lecturer.', people, link: '/admin/students', action: 'Open Manage Students' }
    case 'role':
      return { icon: '🪪', title: { admin: 'You are now an admin', lecturer: 'You are now a lecturer', student: 'You are now a student' }[data.role], text: 'Your menu has changed. Log out and log in again if you cannot see it yet.', link: `/${role}`, action: 'Open my dashboard' }
    case 'class_joined':
      return { icon: '🏫', title: `You joined class ${data.class}`, text: 'Tasks and homework from your lecturer will arrive here.', link: '/student', action: 'Open my dashboard' }
    case 'new_students':
      return { icon: '🧑‍🎓', title: people.length === 1 ? `1 new student in class ${data.class}` : `${people.length} new students in class ${data.class}`, people, link: '/lecturer', action: 'Open my dashboard' }
    case 'class_given':
      return { icon: '🏫', title: `You now teach class ${data.class}`, text: 'You can see its students and send them tasks.', link: '/lecturer', action: 'Open my dashboard' }
    case 'homework':
      return { icon: '🎮', tag: 'Homework', name: data.title, due: data.due, text: 'Your lecturer gave your class a homework game. Finish it before the due time.', link: '/student/class', action: 'Open my homework' }
    case 'badge':
      return { icon: '🏅', title: `New badge: ${data.badge}`, text: 'Great work, Cyber Hero!', link: '/student/achievements', action: 'See my badges' }
    case 'boss':
      return { icon: '⚔️', title: `Your class defeated ${bossOf(data.week).name}!`, text: 'Great teamwork! Every student of the class got 20 XP.', link: '/student/boss', action: 'See the victory' }
    default:
      return { icon: message.due ? '📝' : '✉️', tag: message.due ? 'Task' : 'Message', name: message.title, due: message.due, words: message.text, from: message.from, link: message.link, action: 'Open the page' }
  }
}
