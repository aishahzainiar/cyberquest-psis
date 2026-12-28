import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Avatar from './Avatar'
import SideMenu from './SideMenu'
import UnreadCount from './UnreadCount'
import { CHAPTERS, subtopicPath } from './syllabus'
import { t } from './lang'
import { useUnread } from './lib/inbox'
import './AdminDashboard.css'
import './Syllabus.css'

// What only lecturers and admins can open, below the menu that everybody has.
const MANAGE = {
  student: [],
  lecturer: [
    ['/lecturer/classes', '🏫 My Classes'],
    ['/lecturer/reports', '📑 Reports'],
    ['/lecturer/game-maker', '🕹️ My Quizzes'],
    ['/lecturer/boards', '📌 My Boards'],
    ['/student', '📚 Learning Path'],
  ],
  admin: [
    ['/student', '📚 Learning Path'],
    ['/admin/students', '🎓 Manage Students'],
    ['/admin/lecturers', '👩‍🏫 Manage Lecturers'],
    ['/admin/admins', '🛡️ Manage Admins'],
    ['/admin/classes', '🏫 Manage Classes'],
    ['/admin/content', '🗂️ Content Manager'],
    ['/admin/analytics', '📊 Analytics'],
    ['/admin/reports', '📑 Reports'],
    ['/admin/surveys', '📋 Research Surveys'],
    ['/admin/game-maker', '🕹️ My Quizzes'],
    ['/admin/boards', '📌 My Boards'],
  ],
}

function MenuLink({ to, end, children }) {
  return <NavLink className="sidebar-link" to={to} end={end}>{children}</NavLink>
}

// The chapter of the page that is open now, or null.
const chapterAt = (pathname) => Number(pathname.match(/^\/student\/(?:topics|quiz|survey)\/(\d+)/)?.[1]) || null

const inHub = (pathname) => chapterAt(pathname) !== null || pathname.startsWith('/student/tests')

// The syllabus and the tests. Learning Hub drops down the chapters, and a chapter drops down its subtopics,
// case study, quiz and research surveys. They are closed until somebody opens them or goes to a lesson.
function LearningHub() {
  const { pathname } = useLocation()
  const [shownAt, setShownAt] = useState(pathname)
  const [open, setOpen] = useState(() => inHub(pathname))
  const [chapter, setChapter] = useState(() => chapterAt(pathname))
  if (shownAt !== pathname) {
    setShownAt(pathname)
    setOpen(inHub(pathname))
    setChapter(chapterAt(pathname))
  }

  // The lesson that is open now is always in view in the menu.
  useEffect(() => {
    const menu = document.getElementById('side-menu')
    const link = menu?.querySelector('.menu-chapter .active')
    if (!link) return
    const top = link.getBoundingClientRect().top - menu.getBoundingClientRect().top
    if (top < 0 || top > menu.clientHeight - 140) menu.scrollTop += top - menu.clientHeight / 2
  }, [pathname])

  return (
    <>
      <button type="button" className="sidebar-link menu-hub" aria-expanded={open} onClick={() => setOpen(!open)}>📚 Learning Hub <span aria-hidden="true">▾</span></button>
      {open && CHAPTERS.map(({ number, title, subtopics }) => (
        <div className="menu-chapter" key={number}>
          <button type="button" aria-expanded={chapter === number} onClick={() => setChapter(chapter === number ? null : number)}>Chapter {number} · {title} <span aria-hidden="true">▾</span></button>
          {chapter === number && (
            <>
              <MenuLink to={`/student/survey/${number}/pre`}>📋 Pre-Survey</MenuLink>
              {subtopics.map(({ code, name }) => <MenuLink key={code} to={subtopicPath(code)}>{code} {name}</MenuLink>)}
              <MenuLink to={`/student/topics/${number}/mission`}>📂 Case Study</MenuLink>
              <MenuLink to={`/student/quiz/${number}`}>🧠 Chapter Quiz</MenuLink>
              <MenuLink to={`/student/survey/${number}/post`}>📋 Post-Survey</MenuLink>
            </>
          )}
        </div>
      ))}
      {open && <div className="menu-chapter"><MenuLink to="/student/tests">🏆 Test Zone</MenuLink></div>}
    </>
  )
}

// The menu of the main page and of every page after login. It is the same for everybody.
// A visitor sees it too: the pages behind it ask them to log in.
export default function MainMenu() {
  const { user, profile, loading, logout } = useAuth()
  const navigate = useNavigate()
  // Just after switching accounts, the previous user's profile is still here.
  const mine = user && profile?.id === user.id && MANAGE[profile.role] ? profile : null
  const unread = useUnread(mine?.id)
  const home = `/${mine?.role ?? 'student'}`
  const manage = MANAGE[mine?.role] ?? []
  const groups = [
    ['Hero Zone', [
      ['/student/boss', '⚔️ Class Boss'],
      ['/student/shop', '🛒 Hero Shop'],
      ['/student/daily', '🎯 Daily Missions'],
      ['/student/chests', '🎁 Mystery Chest'],
    ]],
    ['Practice', [
      ['/student/scenes', '🎬 3D Simulations'],
      ['/student/quiz-games', '🧩 Quiz Games'],
      ['/student/labs', '🧪 Cyber Labs'],
      [`${home}/simulators`, '🖥️ Tool Simulator'],
      ['/student/games', '🎮 Cyber Games'],
      ['/student/join', '🎯 Join Class Game'],
      // Staff have the boards in their own part of the menu.
      ...(manage.length > 0 ? [] : [['/student/boards', '📌 Class Boards']]),
    ]],
    ['My progress', [
      ['/student/achievements', '🏅 My Badges'],
      ['/student/leaderboard', '🏆 Leaderboard'],
      ['/student/certificate', '📜 My Certificate'],
      ['/student/activity', '🕒 My Activity'],
    ]],
    ...(manage.length > 0 ? [['Manage', manage]] : []),
  ]

  async function handleLogout() {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      alert(t(error.message))
    }
  }

  const visitor = !loading && (
    <>
      <Link className="signup-btn" to="/register">Join Now ↗</Link>
      <Link className="login-btn" to="/login">Log In</Link>
    </>
  )

  return (
    <SideMenu
      name={mine ? `${mine.role.toUpperCase()} PORTAL` : 'LEARN. PLAY. DEFEND.'}
      unread={unread}
      bottom={user ? <button onClick={handleLogout}>↪ Log Out</button> : visitor}
    >
      {mine && (
        <>
          <NavLink className="profile-link" to={`${home}/profile`}>
            <Avatar picture={mine.avatar} color={mine.avatar_color} outfit={mine.outfit} />
            <div>
              <strong>{mine.username || mine.full_name}</strong>
              <small>Edit Profile</small>
            </div>
          </NavLink>
          <NavLink className="inbox-link" to={`${home}/inbox`}><span>🔔 Inbox</span>{unread > 0 && <UnreadCount count={unread} />}</NavLink>
        </>
      )}

      <p className="sidebar-label">START</p>
      <MenuLink to="/" end>🏠 Home</MenuLink>
      <MenuLink to={home} end>📋 My Dashboard</MenuLink>
      <LearningHub />

      {groups.map(([name, links]) => (
        <div className="menu-group" key={name}>
          <p className="sidebar-label">{name.toUpperCase()}</p>
          {links.map(([to, text]) => <MenuLink key={to} to={to} end={to === '/student'}>{text}</MenuLink>)}
        </div>
      ))}
    </SideMenu>
  )
}
