import { Outlet } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import BadgeRail from './BadgeRail'
import MainMenu from './MainMenu'
import './AdminDashboard.css'

// The menu and page area shared by every page after login.
export default function PortalLayout() {
  const { profile } = useAuth()

  return (
    <div className="admin-layout">
      <MainMenu />
      <BadgeRail>
        <main className="admin-main">
          <Outlet context={{ profile }} />
        </main>
      </BadgeRail>
    </div>
  )
}
