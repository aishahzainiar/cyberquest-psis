import { NavLink } from 'react-router-dom'
import PortalLayout from './PortalLayout'
import RequireRole from './RequireRole'

export default function LecturerLayout() {
  return (
    <RequireRole role="lecturer">
      <PortalLayout name="LECTURER PORTAL">
        <NavLink className="sidebar-link" to="/lecturer" end>🏠 My Classes</NavLink>
      </PortalLayout>
    </RequireRole>
  )
}
