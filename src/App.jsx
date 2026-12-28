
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
import { testCard, topicCards } from './topicCards'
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
import ByteChat from './ByteChat'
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
import Showcase from './Showcase'
import ManageSurveys from './ManageSurveys'
import Sky from './Sky'
import SurveyPage from './SurveyPage'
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
import ClassBoss from './ClassBoss'
import HeroShop from './HeroShop'
import DailyMissions from './DailyMissions'
import MysteryChest from './MysteryChest'
import Certificate from './Certificate'
import Achievements from './Achievements'
import MyActivity from './MyActivity'
import AdminDashboard from './AdminDashboard'
import MyClasses from './MyClasses'
import LearningPath from './LearningPath'
import TestHub from './TestHub'
import TestPlay from './TestPlay'
import ClassRoom from './ClassRoom'
import MyBoards from './MyBoards'
import BoardEditor from './BoardEditor'
import BoardPage from './BoardPage'
import ManageClasses from './ManageClasses'
import ManageUsers from './ManageUsers'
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
                <h2>Start your <span>learning path.</span></h2>
                <p>Complete all five chapters, step by step. Tap a hero to say hi!</p>
              </div>
            </div>

            <div className="topic-grid centered">
              {[...topicCards, testCard].map((topic) => (
                <article className="topic-card with-about" key={topic.number}>
                  <TopicArt number={topic.number} />
                  <div className="topic-info">
                    <span className="topic-label">{topic === testCard ? 'PRE-TEST TO POST-TEST' : `CHAPTER ${topic.number}`}</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.about}</p>
                    {topic === testCard
                      ? <Link className="topic-btn" to="/student/tests">Open the Test Zone →</Link>
                      : <Link className="topic-btn" to={`/student/topics/${topic.number}`}>Start Learning →</Link>}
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
                <p>Try every mission here in 3D. Click the glowing circles!</p>
              </div>
            </div>
          </section>

          <Showcase />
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
          <Route path="users" element={<ManageUsers role="all" />} />
          <Route path="users/admins" element={<ManageUsers role="admin" />} />
          <Route path="lecturers" element={<ManageUsers role="lecturer" />} />
          <Route path="classes" element={<ManageClasses />} />
          <Route path="students" element={<ManageUsers role="student" />} />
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
          <Route path="tests" element={<TestHub />} />
          <Route path="tests/:testId" element={<TestPlay key={pathname} />} />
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
          <Route path="boss" element={<ClassBoss />} />
          <Route path="shop" element={<HeroShop />} />
          <Route path="daily" element={<DailyMissions />} />
          <Route path="chests" element={<MysteryChest />} />
          <Route path="certificate" element={<Certificate />} />
          <Route path="profile" element={<Profile />} />
          <Route path="inbox" element={<Inbox key={pathname} />} />
        </Route>
        <Route path="*" element={<HomePage />} />
      </Routes>
      <ProfileGate />
      <ByteChat />
    </>
  )
}

export default App
