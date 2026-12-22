import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Avatar from './Avatar'
import SideMenu from './SideMenu'
import './AdminDashboard.css'

// What only lecturers and admins can open, below the menu that everybody has.
const MANAGE = {
  student: [],
  lecturer: [
    ['/student', '📚 Learning Topics'],
    ['/lecturer/game-maker', '🕹️ Game Maker'],
  ],
  admin: [
    ['/student', '📚 Learning Topics'],
    ['/admin/lecturers', '👩‍🏫 Manage Lecturers'],
    ['/admin/classes', '🏫 Manage Classes'],
    ['/admin/students', '🎓 Manage Students'],
    ['/admin/content', '🗂️ Content Manager'],
    ['/admin/analytics', '📊 Analytics'],
    ['/admin/game-maker', '🕹️ Game Maker'],
  ],
}

function MenuLink({ to, end, children }) {
  return <NavLink className="sidebar-link" to={to} end={end}>{children}</NavLink>
}

// The menu of the main page and of every page after login. It is the same for everybody.
// A visitor sees it too: the pages behind it ask them to log in.
export default function MainMenu() {
  const { user, profile, loading, logout } = useAuth()
  const navigate = useNavigate()
  // Just after switching accounts, the previous user's profile is still here.
  const mine = user && profile?.id === user.id && MANAGE[profile.role] ? profile : null
  const home = `/${mine?.role ?? 'student'}`
  const manage = MANAGE[mine?.role] ?? []

  async function handleLogout() {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      alert(error.message)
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
      bottom={user ? <button onClick={handleLogout}>↪ Log Out</button> : visitor}
    >
      {mine && (
        <NavLink className="profile-link" to={`${home}/profile`}>
          <Avatar picture={mine.avatar} color={mine.avatar_color} />
          <div>
            <strong>{mine.username || mine.full_name}</strong>
            <small>Edit Profile</small>
          </div>
        </NavLink>
      )}

      <p className="sidebar-label">MAIN MENU</p>
      <MenuLink to={home} end>🏠 My Dashboard</MenuLink>
      <MenuLink to="/student/quiz-games">🧩 Quiz Games</MenuLink>
      <MenuLink to="/student/labs">🧪 Cyber Labs</MenuLink>
      <MenuLink to={`${home}/simulators`}>🖥️ Tool Simulator</MenuLink>
      <MenuLink to="/student/games">🎮 Cyber Games</MenuLink>
      <MenuLink to="/student/join">🎯 Join Class Game</MenuLink>
      <MenuLink to="/student/achievements">🏅 My Badges</MenuLink>
      <MenuLink to="/student/leaderboard">🏆 Leaderboard</MenuLink>
      <MenuLink to="/" end>🌐 Main Page</MenuLink>

      {manage.length > 0 && <p className="sidebar-label">MANAGE</p>}
      {manage.map(([to, name]) => <MenuLink key={to} to={to} end={to === '/student'}>{name}</MenuLink>)}
    </SideMenu>
  )
}
