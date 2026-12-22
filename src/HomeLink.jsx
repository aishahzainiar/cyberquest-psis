import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'

// The way back to the chapters. They are on the dashboard of a student,
// and on a page of their own for lecturers and admins.
export default function HomeLink({ className, before }) {
  const { profile } = useAuth()
  return <Link className={className} to="/student">{before} {profile?.role === 'student' ? 'My Dashboard' : 'Learning Path'}</Link>
}
