import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import './App.css'
import './ManageClasses.css'
import './Student.css'

async function fetchDashboard(lecturerId) {
  const [assigned, topics] = await Promise.all([
    supabase
      .from('lecturer_classes')
      .select(`classes(id, class_name, student_enrolments(
        profiles(id, full_name, user_id_number, role, learning_progress(topic_id, notes_completed))
      ))`)
      .eq('lecturer_id', lecturerId),
    supabase.from('topics').select('id, topic_number, title').eq('is_active', true).order('topic_number'),
  ])
  const error = assigned.error || topics.error
  if (error) return { error }

  const classes = assigned.data
    .map((row) => row.classes)
    .filter(Boolean)
    .map((item) => ({
      id: item.id,
      name: item.class_name,
      students: item.student_enrolments
        .map((row) => row.profiles)
        .filter((student) => student?.role === 'student')
        .map((student) => ({
          ...student,
          done: student.learning_progress.filter((row) => row.notes_completed).map((row) => row.topic_id),
        }))
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { classes, topics: topics.data }
}

function ClassProgress({ students, topics }) {
  if (students.length === 0) {
    return <p className="class-empty">No students are enrolled in this class yet.</p>
  }

  const countDone = (student) => topics.filter((topic) => student.done.includes(topic.id)).length
  const possible = students.length * topics.length
  const total = students.reduce((sum, student) => sum + countDone(student), 0)
  const percent = possible ? Math.round((total / possible) * 100) : 0

  return (
    <>
      <section className="student-progress">
        <div className="progress-row">
          <span>Class notes completion · {students.length} student{students.length === 1 ? '' : 's'}</span>
          <strong>{percent}%</strong>
        </div>
        <div className="progress-track"><span style={{ width: `${percent}%` }}></span></div>
      </section>

      <div className="class-table-wrap">
        <table className="class-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Student ID</th>
              {topics.map((topic) => (
                <th key={topic.id} title={topic.title}>Topic {topic.topic_number}</th>
              ))}
              <th>Notes completed</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.user_id_number || '–'}</td>
                {topics.map((topic) => {
                  const done = student.done.includes(topic.id)
                  return (
                    <td key={topic.id}>
                      <span role="img" aria-label={done ? 'Completed' : 'Not completed'}>{done ? '✅' : '–'}</span>
                    </td>
                  )
                })}
                <td>{countDone(student)} of {topics.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default function LecturerDashboard() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [classId, setClassId] = useState('')

  useEffect(() => {
    let mounted = true
    fetchDashboard(profile.id).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [profile.id])

  const classes = data?.classes ?? []
  const current = classes.find((item) => item.id === classId) ?? classes[0]

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">LECTURER PORTAL</span>
          <h1>Welcome, {profile.full_name}! 👋</h1>
          <p>Follow the learning progress of your classes.</p>
        </div>
      </header>

      {!data && <p className="class-empty">Loading your classes...</p>}
      {data?.error && (
        <div className="class-message error" role="alert">Could not load your classes: {data.error.message}</div>
      )}
      {data?.classes && !current && (
        <p className="class-empty">No classes assigned yet. Ask your administrator to assign your classes.</p>
      )}

      {current && (
        <>
          <div className="class-toolbar">
            <label htmlFor="lecturer-class"><strong>Class</strong></label>
            <select id="lecturer-class" value={current.id} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <ClassProgress students={current.students} topics={data.topics} />
        </>
      )}
    </>
  )
}
