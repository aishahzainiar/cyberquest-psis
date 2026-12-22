import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { bestByTopic, percentOf } from './lib/quizAttempts'
import './App.css'
import './ManageClasses.css'
import './Student.css'

async function fetchDashboard(lecturerId) {
  const [assigned, topics, scores] = await Promise.all([
    supabase
      .from('lecturer_classes')
      .select(`classes(id, class_name, student_enrolments(
        profiles(id, full_name, user_id_number, role, learning_progress(topic_id, notes_completed, mission_completed),
          quiz_attempts(topic_id, status, score, max_score),
          xp_transactions(xp_earned), student_achievements(achievements(badge_name, badge_order)))
      ))`)
      .eq('lecturer_id', lecturerId),
    supabase.from('topics').select('id, topic_number, title').eq('is_active', true).order('topic_number'),
    supabase.from('summit_scores').select('student_id, best_stars, games_finished'),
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
          xp: student.xp_transactions.reduce((sum, row) => sum + row.xp_earned, 0),
          badges: student.student_achievements
            .map((row) => row.achievements)
            .filter(Boolean)
            .sort((a, b) => a.badge_order - b.badge_order)
            .map((badge) => badge.badge_name),
          game: scores.data?.find((row) => row.student_id === student.id),
          best: bestByTopic(student.quiz_attempts),
          notes: student.learning_progress.filter((row) => row.notes_completed).map((row) => row.topic_id),
          missions: student.learning_progress.filter((row) => row.mission_completed).map((row) => row.topic_id),
        }))
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
  // The rest of the dashboard still works before summit_game.sql has been run.
  return { classes, topics: topics.data, gameError: scores.error }
}

// kind is 'notes' or 'missions'.
function TopicProgress({ students, topics, kind }) {
  const countDone = (student) => topics.filter((topic) => student[kind].includes(topic.id)).length
  const possible = students.length * topics.length
  const total = students.reduce((sum, student) => sum + countDone(student), 0)
  const percent = possible ? Math.round((total / possible) * 100) : 0

  return (
    <>
      <section className="student-progress">
        <div className="progress-row">
          <span>Class {kind === 'missions' ? 'mission' : 'notes'} completion · {students.length} student{students.length === 1 ? '' : 's'}</span>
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
              <th>Completed</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.user_id_number || '–'}</td>
                {topics.map((topic) => {
                  const done = student[kind].includes(topic.id)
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

function QuizScores({ students, topics }) {
  const scores = students.flatMap((student) =>
    topics.filter((topic) => student.best[topic.id]).map((topic) => percentOf(student.best[topic.id]))
  )
  const average = scores.length
    ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
    : null

  return (
    <>
      <section className="student-progress">
        <div className="progress-row">
          <span>Average of best quiz scores · {scores.length} quiz{scores.length === 1 ? '' : 'zes'} completed</span>
          <strong>{average === null ? 'No scores yet' : `${average}%`}</strong>
        </div>
        <div className="progress-track"><span style={{ width: `${average ?? 0}%` }}></span></div>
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
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.user_id_number || '–'}</td>
                {topics.map((topic) => {
                  const best = student.best[topic.id]
                  return <td key={topic.id}>{best ? `${Number(best.score)}/${Number(best.max_score)}` : '–'}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function XpAndBadges({ students }) {
  const ranked = [...students].sort((a, b) => b.xp - a.xp)

  return (
    <div className="class-table-wrap">
      <table className="class-table">
        <thead>
          <tr><th>Name</th><th>Student ID</th><th>XP</th><th>Badges</th></tr>
        </thead>
        <tbody>
          {ranked.map((student) => (
            <tr key={student.id}>
              <td><strong>{student.full_name}</strong></td>
              <td>{student.user_id_number || '–'}</td>
              <td>{student.xp}</td>
              <td>{student.badges.join(', ') || '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function GameScores({ students, error }) {
  if (error) {
    return <div className="class-message error" role="alert">Could not load the game scores: {error.message}</div>
  }
  const ranked = [...students].sort((a, b) => (b.game?.best_stars ?? 0) - (a.game?.best_stars ?? 0))

  return (
    <div className="class-table-wrap">
      <table className="class-table">
        <thead>
          <tr><th>Name</th><th>Student ID</th><th>Signal Summit best</th><th>Games finished</th></tr>
        </thead>
        <tbody>
          {ranked.map((student) => (
            <tr key={student.id}>
              <td><strong>{student.full_name}</strong></td>
              <td>{student.user_id_number || '–'}</td>
              <td>{student.game ? `⭐ ${student.game.best_stars} of 24` : '–'}</td>
              <td>{student.game?.games_finished ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function LecturerDashboard() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  const [classId, setClassId] = useState('')
  const [view, setView] = useState('notes')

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
          <h1>Welcome, {profile.username || profile.full_name}! 👋</h1>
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
            <select aria-label="Show" value={view} onChange={(e) => setView(e.target.value)}>
              <option value="notes">Notes progress</option>
              <option value="missions">Mission progress</option>
              <option value="quiz">Best quiz scores</option>
              <option value="game">Game scores</option>
              <option value="xp">XP and badges</option>
            </select>
          </div>
          {current.students.length === 0 ? (
            <p className="class-empty">No students are enrolled in this class yet.</p>
          ) : view === 'quiz' ? (
            <QuizScores students={current.students} topics={data.topics} />
          ) : view === 'game' ? (
            <GameScores students={current.students} error={data.gameError} />
          ) : view === 'xp' ? (
            <XpAndBadges students={current.students} />
          ) : (
            <TopicProgress students={current.students} topics={data.topics} kind={view} />
          )}
        </>
      )}
    </>
  )
}
