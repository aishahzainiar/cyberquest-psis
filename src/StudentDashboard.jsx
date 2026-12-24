import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { fetchStudentClasses, openClass } from './lib/myClass'
import ClassTime from './ClassTime'
import DailyCard from './DailyCard'
import JoinClass from './JoinClass'
import LearningPath from './LearningPath'
import './App.css'
import './ManageClasses.css'
import './MyClasses.css'

function StudentClasses({ profile }) {
  const navigate = useNavigate()
  const [classes, setClasses] = useState(null)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    fetchStudentClasses().then(({ data, error: loadError }) => {
      if (!mounted) return
      setClasses(data ?? [])
      setError(loadError)
    })
    return () => { mounted = false }
  }, [])

  async function reload() {
    const { data } = await fetchStudentClasses()
    if (data) setClasses(data)
  }

  async function open(id) {
    setOpening(true)
    const { error: openError } = await openClass(id)
    if (!openError) return navigate('/student/class')
    setOpening(false)
    setError(openError)
    reload()
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">STUDENT PORTAL</span>
          <h1>Hi, {profile.username || profile.full_name}! 👋</h1>
          <p translate="no">{profile.user_id_number}</p>
        </div>
      </header>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {!classes && <p className="class-empty">Loading your classes...</p>}
      {classes && !(error && classes.length === 0) && <JoinClass open={classes.length === 0} onJoined={reload} />}
      {classes?.length > 0 && <DailyCard />}
      {classes?.length > 0 && <h2 className="admin-section-title">My Classes</h2>}
      <div className="class-cards">
        {classes?.map((item) => (
          <article key={item.id} className={`class-card ${item.status}`}>
            <h2 translate="no">{item.full_name}</h2>
            {item.description && <p translate="no">{item.description}</p>}
            {item.lecturers.length > 0 && <p translate="no">👩‍🏫 {item.lecturers.join(', ')}</p>}
            <ClassTime item={item} />
            {item.status === 'open'
              ? <button type="button" className="primary-btn" disabled={opening} onClick={() => open(item.id)}>View My Class →</button>
              : <p className="class-shut">{item.status === 'soon' ? 'You can open this class when it starts.' : 'You cannot open this class any more. Your results are kept.'}</p>}
          </article>
        ))}
      </div>
    </>
  )
}

// Students choose a class first. Lecturers and admins see the learning path straight away.
export default function StudentDashboard() {
  const { profile } = useOutletContext()
  return profile.role === 'student' ? <StudentClasses profile={profile} /> : <LearningPath />
}
