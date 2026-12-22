import { Link, useOutletContext } from 'react-router-dom'

export default function AdminDashboard() {
  const { profile } = useOutletContext()

  return (
    <>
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

        <Link className="admin-card cyan" id="classes" to="/admin/classes">
          <div className="admin-card-icon">🏫</div>
          <h3>Manage Classes</h3>
          <p>Manage DIT2A, DIT2B, DIT2C and DIT2D.</p>
          <span>Open →</span>
        </Link>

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
    </>
  )
}
