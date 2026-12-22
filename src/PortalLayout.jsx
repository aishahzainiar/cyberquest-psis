import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Avatar from './Avatar'
import './AdminDashboard.css'

// Sidebar and page area shared by the admin, lecturer and student portals.
export default function PortalLayout({ name, children }) {
  const { profile, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      alert(error.message)
    }
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link className="admin-logo" to="/">
          <span>🤖</span>
          <div>
            CYBER<span>QUEST</span>
            <small>{name}</small>
          </div>
        </Link>

        <NavLink className="profile-link" to={`/${profile.role}/profile`}>
          <Avatar picture={profile.avatar} color={profile.avatar_color} />
          <div>
            <strong>{profile.username || profile.full_name}</strong>
            <small>Edit Profile</small>
          </div>
        </NavLink>

        <p className="sidebar-label">MAIN MENU</p>
        {children}
        <Link className="sidebar-link" to="/">🌐 Main Page</Link>

        <div className="sidebar-bottom">
          <button onClick={handleLogout}>↪ Log Out</button>
        </div>
      </aside>

      <main className="admin-main">
        <Outlet context={{ profile }} />
      </main>
    </div>
  )
}
