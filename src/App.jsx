
import './App.css'
import { useEffect } from 'react'
import { supabase } from './lib/supabase'
import Login from './Login'
import Register from './Register'
import { Link, Navigate, Routes, Route } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { pictureUrl } from './noteArt'
import { topicCards } from './topicCards'
import TopicArt from './TopicArt'
import LecturerLayout from './LecturerLayout'
import LecturerDashboard from './LecturerDashboard'
import Avatar from './Avatar'
import Profile from './Profile'
import StudentLayout from './StudentLayout'
import StudentDashboard from './StudentDashboard'
import TopicNotes from './TopicNotes'
import TopicQuiz from './TopicQuiz'
import MissionPlay from './MissionPlay'
import LabHub from './LabHub'
import LabPlay from './LabPlay'
import SimHub from './SimHub'
import SimPlay from './SimPlay'
import ContentHub from './ContentHub'
import ContentPage from './ContentPage'
import SimManager from './SimManager'
import SimPreview from './SimPreview'
import { ALL_GAMES } from './games'
import GameHub from './GameHub'
import CyberGame from './CyberGame'
import SignalSummit from './SignalSummit'
import GameMaker from './GameMaker'
import GameEditor from './GameEditor'
import GameHost from './GameHost'
import JoinGame from './JoinGame'
import ClassGame from './ClassGame'
import Leaderboard from './Leaderboard'
import Achievements from './Achievements'
import AdminLayout from './AdminLayout'
import AdminDashboard from './AdminDashboard'
import ManageClasses from './ManageClasses'
import ManageLecturers from './ManageLecturers'
import ManageStudents from './ManageStudents'
import Analytics from './Analytics'

const DASHBOARDS = { admin: '/admin', lecturer: '/lecturer', student: '/student' }

function HomeNavActions() {
  const { user, profile, logout } = useAuth()

  if (!user) {
    return (
      <div className="nav-actions">
        <Link to="/login" className="login-btn">Log In</Link>
        <Link to="/register" className="signup-btn">Join Now ↗</Link>
      </div>
    )
  }

  const dashboard = profile?.id === user.id ? DASHBOARDS[profile.role] : null
  return (
    <div className="nav-actions">
      <button className="login-btn" onClick={() => logout().catch((error) => alert(error.message))}>Log Out</button>
      {dashboard && <Link to={dashboard} className="signup-btn">My Dashboard</Link>}
      {dashboard && (
        <Link to={`${dashboard}/profile`} className="nav-profile" aria-label="My Profile" title="My Profile">
          <Avatar picture={profile.avatar} color={profile.avatar_color} />
        </Link>
      )}
    </div>
  )
}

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

        <HomeNavActions />
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <div className="welcome-pill">🌌 THE CYBER MULTIVERSE NEEDS YOU</div>
            <h1>
              Become a<br />
              <span>Cyber Hero.</span>
            </h1>
            <p>
              Digital worlds are colliding and new threats are rising.
              Master security skills, complete secret missions and
              join the team that protects them all!
            </p>

            <div className="hero-actions">
              <button className="primary-btn" onClick={() => document.getElementById('topics')?.scrollIntoView({ behavior: 'smooth' })}>
                Explore Learning Hub →
              </button>
              <button className="primary-btn" onClick={() => document.getElementById('missions')?.scrollIntoView({ behavior: 'smooth' })}>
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
            <div className="portal" aria-hidden="true">
              <span className="portal-ring"></span>
              <span className="portal-core"></span>
              <img className="hero-byte" src={pictureUrl('🤖')} alt="" />
              {topicCards.map(({ number, hero }) => (
                <img className={`hero-team team-${number}`} key={number} src={pictureUrl(hero.picture)} alt="" />
              ))}
              <img className="hero-space space-1" src={pictureUrl('🪐')} alt="" />
              <img className="hero-space space-2" src={pictureUrl('☄️')} alt="" />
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
            {topicCards.map((topic) => (
              <article className="topic-card" key={topic.number}>
                <TopicArt number={topic.number} />
                <div className="topic-info">
                  <span className="topic-label">{topic.hero.role}</span>
                  <h3>{topic.title}</h3>
                  <Link className="topic-btn" to={`/student/topics/${topic.number}`}>Start Learning →</Link>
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
            <Link className="primary-btn" to="/student">Explore Missions →</Link>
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
          <Link className="arena-btn" to="/student">Enter Quiz Arena →</Link>
        </section>

        <section className="arena-section" id="labs">
          <div className="arena-icon">🧪</div>
          <div>
            <span className="eyebrow">CYBER LABS</span>
            <h2>Do it yourself. <span>Think like an analyst!</span></h2>
            <p>Use a terminal, build a firewall, break codes and hunt an attacker in the logs.</p>
          </div>
          <Link className="arena-btn" to="/student/labs">Open the Labs →</Link>
        </section>

        <section className="arena-section" id="game">
          <div className="arena-icon">🎮</div>
          <div>
            <span className="eyebrow">CYBER GAMES</span>
            <h2>{ALL_GAMES.length} worlds. <span>Play and protect!</span></h2>
            <p>Catch phishing, tame malware, guard a gate, crack a safe and more.</p>
          </div>
          <Link className="arena-btn" to="/student/games">Play Now →</Link>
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
        <Route path="analytics" element={<Analytics />} />
        <Route path="content" element={<ContentHub />} />
        <Route path="content/:kind" element={<ContentPage />} />
        <Route path="content/:kind/:id" element={<ContentPage />} />
        <Route path="simulators" element={<SimManager />} />
        <Route path="simulators/:labId" element={<SimPreview />} />
        <Route path="game-maker" element={<GameMaker />} />
        <Route path="game-maker/new" element={<GameEditor />} />
        <Route path="game-maker/:gameId" element={<GameEditor />} />
        <Route path="game-maker/room/:roomId" element={<GameHost />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="/lecturer" element={<LecturerLayout />}>
        <Route index element={<LecturerDashboard />} />
        <Route path="simulators" element={<SimManager />} />
        <Route path="simulators/:labId" element={<SimPreview />} />
        <Route path="game-maker" element={<GameMaker />} />
        <Route path="game-maker/new" element={<GameEditor />} />
        <Route path="game-maker/:gameId" element={<GameEditor />} />
        <Route path="game-maker/room/:roomId" element={<GameHost />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="/student" element={<StudentLayout />}>
        <Route index element={<StudentDashboard />} />
        <Route path="topics/:topicNumber" element={<TopicNotes />} />
        <Route path="quiz" element={<Navigate to="/student" replace />} />
        <Route path="quiz/:topicNumber" element={<TopicQuiz />} />
        <Route path="missions" element={<Navigate to="/student" replace />} />
        <Route path="missions/:missionId" element={<MissionPlay />} />
        <Route path="labs" element={<LabHub />} />
        <Route path="labs/:labId" element={<LabPlay />} />
        <Route path="simulators" element={<SimHub />} />
        <Route path="simulators/:labId" element={<SimPlay />} />
        <Route path="games" element={<GameHub />} />
        <Route path="games/signal-summit" element={<SignalSummit />} />
        <Route path="games/:gamePath" element={<CyberGame />} />
        <Route path="join" element={<JoinGame />} />
        <Route path="join/:roomId" element={<ClassGame />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<HomePage />} />
    </Routes>
  )
}

export default App
