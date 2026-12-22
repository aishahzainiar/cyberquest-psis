import { NavLink } from 'react-router-dom'
import PortalLayout from './PortalLayout'
import RequireRole from './RequireRole'

export default function AdminLayout() {
  return (
    <RequireRole role="admin">
      <PortalLayout name="ADMIN PORTAL">
        <NavLink className="sidebar-link" to="/admin" end>🏠 Overview</NavLink>
        <NavLink className="sidebar-link" to="/admin/lecturers">👩‍🏫 Manage Lecturers</NavLink>
        <NavLink className="sidebar-link" to="/admin/classes">🏫 Manage Classes</NavLink>
        <NavLink className="sidebar-link" to="/admin/students">🎓 Manage Students</NavLink>
        <NavLink className="sidebar-link" to="/admin/content">🗂️ Content Manager</NavLink>
        <NavLink className="sidebar-link" to="/admin/analytics">📊 Analytics</NavLink>
        <NavLink className="sidebar-link" to="/admin/simulators">🖥️ Tool Simulator</NavLink>
        <NavLink className="sidebar-link" to="/admin/game-maker">🎮 Game Maker</NavLink>
      </PortalLayout>
    </RequireRole>
  )
}
