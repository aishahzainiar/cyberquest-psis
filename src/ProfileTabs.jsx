import { NavLink } from 'react-router-dom'
import { useAuth } from './context/AuthContext'

// My Profile and Inbox are two sides of the same page.
export default function ProfileTabs() {
  const { profile } = useAuth()
  return (
    <nav className="profile-tabs" aria-label="My account">
      <NavLink className="class-btn" to={`/${profile.role}/profile`}>👤 My Profile</NavLink>
      <NavLink className="class-btn" to={`/${profile.role}/inbox`}>🔔 Inbox</NavLink>
    </nav>
  )
}
