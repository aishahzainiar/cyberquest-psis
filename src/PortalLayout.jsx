import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import './AdminDashboard.css'

// Sidebar and page area shared by the admin and student portals.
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
        <div className="admin-logo">
          <span>🤖</span>
          <div>
            CYBER<span>QUEST</span>
            <small>{name}</small>
          </div>
        </div>

        <p className="sidebar-label">MAIN MENU</p>
        {children}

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
