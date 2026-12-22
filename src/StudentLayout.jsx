import { NavLink } from 'react-router-dom'
import PortalLayout from './PortalLayout'
import RequireRole from './RequireRole'

export default function StudentLayout() {
  return (
    <RequireRole role="student">
      <PortalLayout name="STUDENT PORTAL">
        <NavLink className="sidebar-link" to="/student" end>🏠 My Dashboard</NavLink>
        <NavLink className="sidebar-link" to="/student/missions">🚀 Cyber Missions</NavLink>
        <NavLink className="sidebar-link" to="/student/quiz">🧠 Quiz Arena</NavLink>
        <NavLink className="sidebar-link" to="/student/games">🎮 Cyber Games</NavLink>
        <NavLink className="sidebar-link" to="/student/achievements">🏅 My Badges</NavLink>
        <NavLink className="sidebar-link" to="/student/leaderboard">🏆 Leaderboard</NavLink>
      </PortalLayout>
    </RequireRole>
  )
}
