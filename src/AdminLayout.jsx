
import { useAuth } from './context/AuthContext'
import { useNavigate, Navigate, NavLink, Outlet } from 'react-router-dom'
import './AdminDashboard.css'

export default function AdminLayout() {
  const { user, profile, loading, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      alert(error.message)
    }
  }

  if (loading || (user && !profile)) {
    return <div className="admin-loading">Loading Admin Dashboard...</div>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="admin-loading">
        <h2>Access Denied</h2>
        <p>This page is for administrators only.</p>
        <button onClick={() => navigate('/')}>Back to Home</button>
      </div>
    )
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-logo">
          <span>🤖</span>
          <div>
            CYBER<span>QUEST</span>
            <small>ADMIN PORTAL</small>
          </div>
        </div>

        <p className="sidebar-label">MAIN MENU</p>
        <NavLink className="sidebar-link" to="/admin" end>🏠 Overview</NavLink>
        <NavLink className="sidebar-link" to="/admin/lecturers">👩‍🏫 Manage Lecturers</NavLink>
        <NavLink className="sidebar-link" to="/admin/classes">🏫 Manage Classes</NavLink>
        <NavLink className="sidebar-link" to="/admin/students">🎓 Manage Students</NavLink>
        <a className="sidebar-link" href="/admin#analytics">📊 Analytics</a>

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
