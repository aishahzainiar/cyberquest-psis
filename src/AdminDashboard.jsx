
import { useAuth } from './context/AuthContext'
import { useNavigate, Navigate } from 'react-router-dom'
import './AdminDashboard.css'

export default function AdminDashboard() {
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
        <a className="sidebar-link active" href="#overview">🏠 Overview</a>
        <a className="sidebar-link" href="#lecturers">👩‍🏫 Manage Lecturers</a>
        <a className="sidebar-link" href="#classes">🏫 Manage Classes</a>
        <a className="sidebar-link" href="#students">🎓 Manage Students</a>
        <a className="sidebar-link" href="#analytics">📊 Analytics</a>

        <div className="sidebar-bottom">
          <button onClick={handleLogout}>↪ Log Out</button>
        </div>
      </aside>

      <main className="admin-main" id="overview">
        <header className="admin-header">
          <div>
            <span className="admin-eyebrow">ADMIN CONTROL CENTER</span>
            <h1>Welcome back, {profile.full_name || 'Administrator'}! 👋</h1>
            <p>Manage your CYBERQUEST learning platform.</p>
          </div>
          <div className="admin-avatar">👑</div>
        </header>

        <section className="admin-welcome">
          <div>
            <span>🚀 YOUR PLATFORM, YOUR CONTROL</span>
            <h2>Ready to manage CYBERQUEST?</h2>
            <p>Manage lecturers, classes and students from one place.</p>
          </div>
          <div className="admin-welcome-bot">🤖</div>
        </section>

        <h2 className="admin-section-title">Platform Management</h2>

        <section className="admin-grid">
          <article className="admin-card lavender" id="lecturers">
            <div className="admin-card-icon">👩‍🏫</div>
            <h3>Manage Lecturers</h3>
            <p>Add, update and manage lecturer accounts.</p>
            <span>Coming next →</span>
          </article>

          <article className="admin-card cyan" id="classes">
            <div className="admin-card-icon">🏫</div>
            <h3>Manage Classes</h3>
            <p>Manage DIT2A, DIT2B, DIT2C and DIT2D.</p>
            <span>Coming next →</span>
          </article>

          <article className="admin-card mint" id="students">
            <div className="admin-card-icon">🎓</div>
            <h3>Manage Students</h3>
            <p>Register students and manage enrolments.</p>
            <span>Coming next →</span>
          </article>

          <article className="admin-card pink" id="analytics">
            <div className="admin-card-icon">📊</div>
            <h3>Learning Analytics</h3>
            <p>Monitor learning progress and performance.</p>
            <span>Coming next →</span>
          </article>
        </section>

        <footer className="admin-footer">
          CYBERQUEST · Learn. Play. Defend. 💜
        </footer>
      </main>
    </div>
  )
}
