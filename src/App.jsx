
import './App.css'
import { useEffect } from 'react'
import { supabase } from './lib/supabase'
import Login from './Login'
import Register from './Register'
import { Link, Routes, Route } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import AdminDashboard from './AdminDashboard'
import ManageClasses from './ManageClasses'
import ManageLecturers from './ManageLecturers'
import ManageStudents from './ManageStudents'

const topics = [
  { number: '01', title: 'Introduction to Cybersecurity', icon: '🛡️', color: 'purple', progress: 0 },
  { number: '02', title: 'Methods of Security Attacks', icon: '🎯', color: 'pink', progress: 0 },
  { number: '03', title: 'Countermeasure in Cybersecurity', icon: '🔐', color: 'cyan', progress: 0 },
  { number: '04', title: 'Information Security Governance', icon: '📋', color: 'mint', progress: 0 },
  { number: '05', title: 'Information Assurance Management', icon: '🌐', color: 'yellow', progress: 0 },
]

function HomePage() {
  useEffect(() => {
  async function testConnection() {
    const { data, error } = await supabase
      .from('topics')
      .select('topic_number, title')
      .order('topic_number')

    if (error) {
      console.error('Supabase connection error:', error.message)
    } else {
      console.log('Supabase connection successful!')
      console.log('Topics:', data)
    }
  }

  testConnection()
}, [])
  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#">
          <span className="brand-icon">C</span>
          <span>CYBER<span className="brand-purple">QUEST</span><small>LEARN. PLAY. DEFEND.</small></span>
        </a>

        <nav>
          <a className="nav-active" href="#home">Home</a>
          <a href="#topics">Learning Hub</a>
          <a href="#missions">Missions</a>
          <a href="#arena">Quiz Arena</a>
        </nav>

        <div className="nav-actions">
          <Link to="/login" className="login-btn">Log In</Link>
          <Link to="/register" className="signup-btn">Join Now ↗</Link>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <div className="welcome-pill">✨ YOUR CYBER ADVENTURE STARTS HERE</div>
            <h1>
              Become a<br />
              <span>Cyber Hero.</span>
            </h1>
            <p>
              Explore the cyber world, master security skills and
              complete exciting missions. Your journey to becoming
              a Cyber Guardian starts now!
            </p>

            <div className="hero-actions">
              <button className="primary-btn" onClick={() => document.getElementById('topics')?.scrollIntoView({ behavior: 'smooth' })}>
                Explore Learning Hub →
              </button>
              <button className="secondary-btn" onClick={() => document.getElementById('missions')?.scrollIntoView({ behavior: 'smooth' })}>
                🎮 View Missions
              </button>
            </div>

            <div className="hero-proof">
              <span>⭐</span>
              <div><strong>5 Learning Topics</strong><small>One exciting cyber journey</small></div>
              <span className="proof-divider"></span>
              <span>🏆</span>
              <div><strong>Level Up!</strong><small>Learn, earn and achieve</small></div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="float-card float-top">⚡ Cyber Power!</div>
            <div className="mascot-circle">
              <div className="mascot">🤖</div>
              <span className="mascot-spark">✦</span>
            </div>
            <div className="float-card float-bottom">🛡️ BYTE is ready!</div>
            <div className="hero-decoration decoration-one">✦</div>
            <div className="hero-decoration decoration-two">✧</div>
          </div>
        </section>

        <section className="stats">
          <div><strong>05</strong><span>Learning Topics</span></div>
          <div><strong>100</strong><span>Quiz Questions</span></div>
          <div><strong>05</strong><span>Cyber Missions</span></div>
          <div><strong>06</strong><span>Achievement Badges</span></div>
        </section>

        <section className="section" id="topics">
          <div className="section-heading">
            <div>
              <span className="eyebrow">📚 LEARNING HUB</span>
              <h2>Choose your <span>learning path.</span></h2>
              <p>Five topics. Countless skills. One Cyber Hero journey.</p>
            </div>
            <a href="#topics" className="view-all">View all topics →</a>
          </div>

          <div className="topic-grid">
            {topics.map((topic) => (
              <article className="topic-card" key={topic.number}>
                <div className={`topic-art ${topic.color}`}>
                  <span className="topic-number">{topic.number}</span>
                  <span className="topic-icon">{topic.icon}</span>
                </div>
                <div className="topic-info">
                  <span className="topic-label">CYBERSECURITY FUNDAMENTALS</span>
                  <h3>{topic.title}</h3>
                  <div className="progress-row">
                    <span>Progress</span><strong>{topic.progress}%</strong>
                  </div>
                  <div className="progress-track"><span style={{ width: `${topic.progress}%` }}></span></div>
                  <button className="topic-btn" onClick={() => alert(`${topic.title} – Learning module coming soon!`)}>
                    Start Learning →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mission-section" id="missions">
          <div className="mission-copy">
            <span className="eyebrow">🎮 CYBER MISSIONS</span>
            <h2>Ready for your<br /><span>next mission?</span></h2>
            <p>Put your cybersecurity knowledge to the test. Investigate threats, defend networks and protect the digital world!</p>
            <button className="primary-btn" onClick={() => alert('Cyber Missions module coming soon!')}>Explore Missions →</button>
          </div>
          <div className="mission-art">
            <div className="mission-icon">🕵️</div>
            <div className="mission-sticker">MISSION<br />CONTROL 🚀</div>
          </div>
        </section>

        <section className="arena-section" id="arena">
          <div className="arena-icon">🧠</div>
          <div>
            <span className="eyebrow">QUIZ ARENA</span>
            <h2>Think fast. <span>Score high!</span></h2>
            <p>Challenge yourself with 100 questions across five cybersecurity topics.</p>
          </div>
          <button className="arena-btn" onClick={() => alert('Quiz Arena coming soon!')}>Enter Quiz Arena →</button>
        </section>
      </main>

      <footer>
        <a className="brand footer-brand" href="#">
          <span className="brand-icon">C</span>
          <span>CYBER<span className="brand-purple">QUEST</span><small>LEARN. PLAY. DEFEND.</small></span>
        </a>
        <p>© 2026 CYBERQUEST · Cybersecurity Fundamentals · PSIS</p>
        <span>Made for future Cyber Guardians 💜</span>
      </footer>
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="lecturers" element={<ManageLecturers />} />
        <Route path="classes" element={<ManageClasses />} />
        <Route path="students" element={<ManageStudents />} />
      </Route>
      <Route path="*" element={<HomePage />} />
    </Routes>
  )
}

export default App
