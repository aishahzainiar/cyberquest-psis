
import './App.css'
import './Home.css'
import { useContentRound, useLanguage } from './lang'
import './lib/contentLanguage'
import { lazy, Suspense, useEffect } from 'react'
import { supabase } from './lib/supabase'
import Login from './Login'
import Register from './Register'
import { Link, Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { pictureUrl } from './noteArt'
import { topicCards } from './topicCards'
import { CHAPTERS } from './syllabus'
import TopicArt from './TopicArt'
import HeroTest from './HeroTest'
import Reports from './Reports'
import RequireRole from './RequireRole'
import PortalLayout from './PortalLayout'
import LecturerDashboard from './LecturerDashboard'
import BadgeRail from './BadgeRail'
import MainMenu from './MainMenu'
import Profile from './Profile'
import ProfileGate from './ProfileGate'
import StudentDashboard from './StudentDashboard'
import ChapterPage, { ChapterMission } from './ChapterPage'
import SubtopicPage from './SubtopicPage'
import TopicQuiz from './TopicQuiz'
import MissionPlay from './MissionPlay'
import PracticeHub from './PracticeHub'
import PracticePlay from './PracticePlay'
import LabHub from './LabHub'
import LabPlay from './LabPlay'
import SimHub from './SimHub'
import SimPlay from './SimPlay'
import SimRoute from './SimRoute'
import ContentHub from './ContentHub'
import ContentPage from './ContentPage'
import SimManager from './SimManager'
import SimPreview from './SimPreview'
import SceneHub from './SceneHub'
import { SCENES } from './scenes/list'
import ManageSurveys from './ManageSurveys'
import Sky from './Sky'
import SurveyPage from './SurveyPage'
import { ALL_GAMES } from './games'
import GameHub from './GameHub'
import CyberGame from './CyberGame'
import SignalSummit from './SignalSummit'
import GameMaker from './GameMaker'
import GameEditor from './GameEditor'
import GameHost from './GameHost'
import Inbox from './Inbox'
import JoinGame from './JoinGame'
import ClassGame from './ClassGame'
import Leaderboard from './Leaderboard'
import Achievements from './Achievements'
import MyActivity from './MyActivity'
import AdminDashboard from './AdminDashboard'
import MyClasses from './MyClasses'
import LearningPath from './LearningPath'
import ClassRoom from './ClassRoom'
import MyBoards from './MyBoards'
import BoardEditor from './BoardEditor'
import BoardPage from './BoardPage'
import ManageClasses from './ManageClasses'
import ManageLecturers from './ManageLecturers'
import ManageStudents from './ManageStudents'
import Analytics from './Analytics'

const ScenePlay = lazy(() => import('./ScenePlay')) // the 3D library is big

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
    <div className="home-layout">
      <MainMenu />
      <BadgeRail>
      <div className="app">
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
              </div>

              <div className="hero-proof">
                <span>⭐</span>
                <div><strong>{CHAPTERS.length} Chapters</strong><small>One exciting cyber journey</small></div>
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

          <HeroTest />

          <section className="section" id="topics">
            <div className="section-heading">
              <div>
                <span className="eyebrow">📚 LEARNING HUB</span>
                <h2>Choose your <span>learning path.</span></h2>
                <p>Five chapters, step by step. One Cyber Hero journey.</p>
              </div>
            </div>

            <div className="topic-grid centered">
              {topicCards.map((topic) => (
                <article className="topic-card with-about" key={topic.number}>
                  <TopicArt number={topic.number} />
                  <div className="topic-info">
                    <span className="topic-label">CHAPTER {topic.number}</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.about}</p>
                    <Link className="topic-btn" to={`/student/topics/${topic.number}`}>Start Learning →</Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="section practice-heading" id="practice">
            <div className="section-heading">
              <div>
                <span className="eyebrow">🚀 CYBER MISSION</span>
                <h2>Choose your <span>cyber mission.</span></h2>
                <p>Play the quiz, practise in the labs and try real security tools.</p>
              </div>
            </div>
          </section>

          <section className="arena-section" id="scenes">
            <div className="arena-icon">🎬</div>
            <div>
              <span className="eyebrow">3D SIMULATIONS</span>
              <h2>{SCENES.length} stories. <span>Watch it happen!</span></h2>
              <p>See attacks, threats and risks move in 3D. Just press Next.</p>
            </div>
            <Link className="arena-btn" to="/student/scenes">Watch in 3D →</Link>
          </section>

          <section className="arena-section" id="quiz-games">
            <div className="arena-icon">🧩</div>
            <div>
              <span className="eyebrow">QUIZ GAMES</span>
              <h2>Drag, match, <span>find the words!</span></h2>
              <p>Practise every chapter in nine question styles. Easy, intermediate and hard.</p>
            </div>
            <Link className="arena-btn" to="/student/quiz-games">Play the Quiz →</Link>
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

          <section className="arena-section" id="simulator">
            <div className="arena-icon">🖥️</div>
            <div>
              <span className="eyebrow">TOOL SIMULATOR</span>
              <h2>Real tools. <span>Safe practice!</span></h2>
              <p>Work with Nmap, Wireshark, Autopsy and FTK Imager, with pretend data.</p>
            </div>
            <Link className="arena-btn" to="/student/simulators">Open the Simulator →</Link>
          </section>
        </main>

        <footer>
          <a className="brand footer-brand" href="#">
            <span className="brand-icon">C</span>
            <span>CYBER<span className="brand-purple">QUEST</span><small>LEARN. PLAY. DEFEND.</small></span>
          </a>
          <p>© 2026 CYBERQUEST · PSIS</p>
          <span>Made for future Cyber Guardians 💜</span>
        </footer>
      </div>
      </BadgeRail>
    </div>
  )
}

function App() {
  const { pathname } = useLocation()
  useLanguage() // shows every page again in the other language
  useContentRound() // and when the Malay of the content arrives
  return (
    <>
      <Sky />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin" element={<RequireRole role="admin"><PortalLayout /></RequireRole>}>
          <Route index element={<AdminDashboard />} />
          <Route path="boards" element={<MyBoards />} />
          <Route path="boards/new" element={<BoardEditor />} />
          <Route path="boards/:boardId/edit" element={<BoardEditor />} />
          <Route path="boards/:boardId" element={<BoardPage key={pathname} />} />
          <Route path="lecturers" element={<ManageLecturers />} />
          <Route path="classes" element={<ManageClasses />} />
          <Route path="students" element={<ManageStudents />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="surveys" element={<ManageSurveys />} />
          <Route path="reports" element={<Reports />} />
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
          <Route path="inbox" element={<Inbox key={pathname} />} />
        </Route>
        <Route path="/lecturer" element={<RequireRole role="lecturer"><PortalLayout /></RequireRole>}>
          <Route index element={<LecturerDashboard />} />
          <Route path="classes" element={<MyClasses />} />
          <Route path="reports" element={<Reports />} />
          <Route path="classes/:classId" element={<ClassRoom key={pathname} />} />
          <Route path="boards" element={<MyBoards />} />
          <Route path="boards/new" element={<BoardEditor />} />
          <Route path="boards/:boardId/edit" element={<BoardEditor />} />
          <Route path="boards/:boardId" element={<BoardPage key={pathname} />} />
          <Route path="simulators" element={<SimManager />} />
          <Route path="simulators/:labId" element={<SimPreview />} />
          <Route path="game-maker" element={<GameMaker />} />
          <Route path="game-maker/new" element={<GameEditor />} />
          <Route path="game-maker/:gameId" element={<GameEditor />} />
          <Route path="game-maker/room/:roomId" element={<GameHost />} />
          <Route path="profile" element={<Profile />} />
          <Route path="inbox" element={<Inbox key={pathname} />} />
        </Route>
        {/* Everybody can learn and play. Lecturers and admins open the simulators in their own portal. */}
        <Route path="/student" element={<RequireRole><PortalLayout /></RequireRole>}>
          <Route index element={<StudentDashboard />} />
          <Route path="class" element={<LearningPath />} />
          <Route path="topics/:topicNumber" element={<ChapterPage />} />
          <Route path="topics/:topicNumber/mission" element={<ChapterMission key={pathname} />} />
          <Route path="topics/:topicNumber/:code" element={<SubtopicPage />} />
          <Route path="quiz" element={<Navigate to="/student" replace />} />
          <Route path="quiz/:topicNumber" element={<TopicQuiz />} />
          <Route path="survey/:topicNumber/:phase" element={<SurveyPage key={pathname} />} />
          <Route path="missions" element={<Navigate to="/student" replace />} />
          <Route path="missions/:missionId" element={<MissionPlay />} />
          <Route path="quiz-games" element={<PracticeHub />} />
          <Route path="quiz-games/:topicNumber/:level" element={<PracticePlay />} />
          <Route path="scenes" element={<SceneHub />} />
          <Route path="scenes/:sceneId" element={<Suspense fallback={<p>Loading the simulation...</p>}><ScenePlay /></Suspense>} />
          <Route path="labs" element={<LabHub />} />
          <Route path="labs/:labId" element={<LabPlay />} />
          <Route path="simulators" element={<SimRoute><SimHub /></SimRoute>} />
          <Route path="simulators/:labId" element={<SimRoute><SimPlay /></SimRoute>} />
          <Route path="games" element={<GameHub />} />
          <Route path="games/signal-summit" element={<SignalSummit />} />
          <Route path="games/:gamePath" element={<CyberGame />} />
          <Route path="boards" element={<MyBoards />} />
          <Route path="boards/:boardId" element={<BoardPage key={pathname} />} />
          <Route path="join" element={<JoinGame />} />
          <Route path="join/:roomId" element={<ClassGame />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="activity" element={<MyActivity />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="profile" element={<Profile />} />
          <Route path="inbox" element={<Inbox key={pathname} />} />
        </Route>
        <Route path="*" element={<HomePage />} />
      </Routes>
      <ProfileGate />
    </>
  )
}

export default App
