import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'

// The way back to the chapters. Students find them in their class.
export default function HomeLink({ className, before }) {
  const { profile } = useAuth()
  const student = profile?.role === 'student'
  return <Link className={className} to={student ? '/student/class' : '/student'}>{before} {student ? 'My Class' : 'Learning Path'}</Link>
}
