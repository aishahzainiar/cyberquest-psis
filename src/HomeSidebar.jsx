import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Avatar from './Avatar'
import SideMenu from './SideMenu'
import './AdminDashboard.css'
import './HomeSidebar.css'

const SECTIONS = [
  ['home', '🏠', 'Home'],
  ['topics', '📚', 'Learning Hub'],
  ['arena', '🧠', 'Quiz Arena'],
  ['labs', '🧪', 'Cyber Labs'],
  ['game', '🎮', 'Cyber Games'],
]
const ROLES = ['admin', 'lecturer', 'student']

// The section in the middle of the screen. A chosen section stays marked until
// the user scrolls, because a short one never reaches the middle.
function useSectionInView() {
  const [current, setCurrent] = useState('home')
  const chosen = useRef(false)

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.find((item) => item.isIntersecting)
      if (entry && !chosen.current) setCurrent(entry.target.id)
    }, { rootMargin: '-45% 0px -54% 0px' })
    for (const [id] of SECTIONS) observer.observe(document.getElementById(id))

    const release = () => { chosen.current = false }
    const events = ['wheel', 'touchmove', 'keydown', 'pointerdown']
    for (const name of events) window.addEventListener(name, release, { passive: true })
    return () => {
      observer.disconnect()
      for (const name of events) window.removeEventListener(name, release)
    }
  }, [])

  const choose = (id) => {
    chosen.current = true
    setCurrent(id)
  }
  return [current, choose]
}

// The menu of the main page.
export default function HomeSidebar() {
  const { user, profile, logout } = useAuth()
  const [current, choose] = useSectionInView()
  const mine = user && profile?.id === user.id && ROLES.includes(profile.role) ? profile : null

  const bottom = (
    <>
      {mine && <Link className="signup-btn" to={`/${mine.role}`}>My Dashboard →</Link>}
      {user
        ? <button onClick={() => logout().catch((error) => alert(error.message))}>↪ Log Out</button>
        : (
          <>
            <Link className="signup-btn" to="/register">Join Now ↗</Link>
            <Link className="login-btn" to="/login">Log In</Link>
          </>
        )}
    </>
  )

  return (
    <SideMenu name="LEARN. PLAY. DEFEND." bottom={bottom}>
      {mine && (
        <Link className="profile-link" to={`/${mine.role}/profile`}>
          <Avatar picture={mine.avatar} color={mine.avatar_color} />
          <div>
            <strong>{mine.username || mine.full_name}</strong>
            <small>Edit Profile</small>
          </div>
        </Link>
      )}

      <p className="sidebar-label">EXPLORE</p>
      <nav aria-label="Main page">
        {SECTIONS.map(([id, icon, name]) => (
          <a key={id} className={`sidebar-link ${current === id ? 'active' : ''}`} href={`#${id}`} aria-current={current === id ? 'location' : undefined} onClick={() => choose(id)}>{icon} {name}</a>
        ))}
      </nav>
    </SideMenu>
  )
}
