import { Link, useOutletContext } from 'react-router-dom'

export default function AdminDashboard() {
  const { profile } = useOutletContext()

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">ADMIN CONTROL CENTER</span>
          <h1>Welcome back, {profile.username || profile.full_name || 'Administrator'}! 👋</h1>
          <p>Manage your CYBERQUEST learning platform.</p>
        </div>
        <div className="admin-avatar">👑</div>
      </header>

      <section className="admin-welcome">
        <div>
          <span>🚀 YOUR PLATFORM, YOUR CONTROL</span>
          <h2>Ready to manage CYBERQUEST?</h2>
          <p>Manage people, classes and all learning content from one place.</p>
        </div>
        <div className="admin-welcome-bot">🤖</div>
      </section>

      <h2 className="admin-section-title">Platform Management</h2>

      <section className="admin-grid">
        <Link className="admin-card pink" to="/admin/users">
          <div className="admin-card-icon">👥</div>
          <h3>Manage Users</h3>
          <p>See all users, and add or change students, lecturers and admins.</p>
          <span>Open →</span>
        </Link>

        <Link className="admin-card lavender" to="/admin/lecturers">
          <div className="admin-card-icon">👩‍🏫</div>
          <h3>Manage Lecturers</h3>
          <p>Add, edit and delete lecturers, and reset their passwords.</p>
          <span>Open →</span>
        </Link>

        <Link className="admin-card cyan" to="/admin/classes">
          <div className="admin-card-icon">🏫</div>
          <h3>Manage Classes</h3>
          <p>Manage DIT2A, DIT2B, DIT2C and DIT2D.</p>
          <span>Open →</span>
        </Link>

        <Link className="admin-card mint" to="/admin/students">
          <div className="admin-card-icon">🎓</div>
          <h3>Manage Students</h3>
          <p>Add, edit and delete students, and reset their passwords.</p>
          <span>Open →</span>
        </Link>

        <Link className="admin-card lavender" to="/admin/content">
          <div className="admin-card-icon">🗂️</div>
          <h3>Content Manager</h3>
          <p>View, add, edit, delete and verify chapters, games and labs.</p>
          <span>Open →</span>
        </Link>

        <Link className="admin-card pink" to="/admin/analytics">
          <div className="admin-card-icon">📊</div>
          <h3>Learning Analytics</h3>
          <p>Monitor learning progress and performance.</p>
          <span>Open →</span>
        </Link>

        <Link className="admin-card cyan" to="/admin/reports">
          <div className="admin-card-icon">📑</div>
          <h3>Reports</h3>
          <p>View and download the reports of classes, lecturers, students and surveys.</p>
          <span>Open →</span>
        </Link>
      </section>

      <footer className="admin-footer">
        CYBERQUEST · Learn. Play. Defend. 💜
      </footer>
    </>
  )
}
