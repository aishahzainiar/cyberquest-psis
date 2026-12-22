import { Navigate, useOutletContext, useParams } from 'react-router-dom'

// Lecturers and admins open and try the simulators in their own portal.
export default function SimRoute({ children }) {
  const { profile } = useOutletContext()
  const { labId } = useParams()
  if (profile.role === 'student') return children
  return <Navigate to={`/${profile.role}/simulators${labId ? `/${labId}` : ''}`} replace />
}
