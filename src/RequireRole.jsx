import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import './AdminDashboard.css'

export default function RequireRole({ role, children }) {
  const { user, profile, loading } = useAuth()
  const navigate = useNavigate()

  if (!loading && !user) return <Navigate to="/login" replace />

  // Just after switching accounts, the previous user's profile is still here.
  if (loading || profile?.id !== user.id) {
    return <div className="admin-loading">Loading CYBERQUEST...</div>
  }

  if (profile.role !== role) {
    return (
      <div className="admin-loading">
        <h2>Access Denied</h2>
        <p>This page is for {role} accounts only.</p>
        <button onClick={() => navigate('/')}>Back to Home</button>
      </div>
    )
  }

  return children
}
