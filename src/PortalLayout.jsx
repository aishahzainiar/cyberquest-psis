import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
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

// Sidebar and page area shared by every page after login. The sidebar is the same for everybody.
export default function PortalLayout() {
  const { profile, logout } = useAuth()
  const navigate = useNavigate()
  const home = `/${profile.role}`
  const manage = MANAGE[profile.role]

  async function handleLogout() {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      alert(error.message)
    }
  }

  return (
    <div className="admin-layout">
      <SideMenu name={`${profile.role.toUpperCase()} PORTAL`} bottom={<button onClick={handleLogout}>↪ Log Out</button>}>
        <NavLink className="profile-link" to={`${home}/profile`}>
          <Avatar picture={profile.avatar} color={profile.avatar_color} />
          <div>
            <strong>{profile.username || profile.full_name}</strong>
            <small>Edit Profile</small>
          </div>
        </NavLink>

        <p className="sidebar-label">MAIN MENU</p>
        <MenuLink to={home} end>🏠 My Dashboard</MenuLink>
        <MenuLink to="/student/labs">🧪 Cyber Labs</MenuLink>
        <MenuLink to={`${home}/simulators`}>🖥️ Tool Simulator</MenuLink>
        <MenuLink to="/student/games">🎮 Cyber Games</MenuLink>
        <MenuLink to="/student/join">🎯 Join Class Game</MenuLink>
        <MenuLink to="/student/achievements">🏅 My Badges</MenuLink>
        <MenuLink to="/student/leaderboard">🏆 Leaderboard</MenuLink>
        <Link className="sidebar-link" to="/">🌐 Main Page</Link>

        {manage.length > 0 && <p className="sidebar-label">MANAGE</p>}
        {manage.map(([to, name]) => <MenuLink key={to} to={to} end={to === '/student'}>{name}</MenuLink>)}
      </SideMenu>

      <main className="admin-main">
        <Outlet context={{ profile }} />
      </main>
    </div>
  )
}
