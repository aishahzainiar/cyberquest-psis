import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import './AdminDashboard.css'

const ROLES = ['student', 'lecturer', 'admin']

// Without a role, every account that is logged in may open the page.
export default function RequireRole({ role, children }) {
  const { user, profile, loading } = useAuth()
  const navigate = useNavigate()

  if (!loading && !user) return <Navigate to="/login" replace />

  // Just after switching accounts, the previous user's profile is still here.
  if (loading || profile?.id !== user.id) {
    return <div className="admin-loading">Loading CYBERQUEST...</div>
  }

  if (role ? profile.role !== role : !ROLES.includes(profile.role)) {
    return (
      <div className="admin-loading">
        <h2>Access Denied</h2>
        <p>{role ? `This page is for ${role} accounts only.` : 'Your account has no role yet. Please tell your administrator.'}</p>
        <button onClick={() => navigate('/')}>Back to Home</button>
      </div>
    )
  }

  return children
}
