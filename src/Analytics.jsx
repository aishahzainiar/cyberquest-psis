import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { bestByTopic, percentOf } from './lib/quizAttempts'
import './App.css'
import './ManageClasses.css'
import './Analytics.css'

const PAGE_SIZE = 500

// Supabase returns a limited number of rows per request, so read page by page.
async function fetchStudents() {
  const students = []
  for (;;) {
    const { data, error } = await supabase
      .from('profiles')
      .select(`id, student_enrolments(class_id), xp_transactions(xp_earned),
        learning_progress(class_id, topic_id, notes_completed, mission_completed),
        quiz_attempts(class_id, topic_id, status, score, max_score)`)
      .eq('role', 'student')
      .order('id')
      .range(students.length, students.length + PAGE_SIZE - 1)
    if (error) return { error }
    students.push(...data)
    if (data.length < PAGE_SIZE) return { data: students }
  }
}

async function fetchAnalytics() {
  const [students, classes, topics] = await Promise.all([
    fetchStudents(),
    supabase.from('classes').select('id, class_name').eq('is_active', true).order('class_name'),
    supabase.from('topics').select('id, topic_number, title').eq('is_active', true).order('topic_number'),
  ])
  const error = students.error || classes.error || topics.error
  if (error) return { error: error.code === '42703' ? { message: 'Run supabase/class_sessions.sql in Supabase first.' } : error }

  return {
    classes: classes.data,
    topics: topics.data,
    students: students.data.map((student) => {
      const classIds = student.student_enrolments.map((row) => row.class_id)
      // The steps in these classes. Every class has its own steps.
      const work = (ids) => {
        const inside = (row) => ids.includes(row.class_id)
        const topicsWith = (field) => student.learning_progress.filter((row) => row[field] && inside(row)).map((row) => row.topic_id)
        return { notes: topicsWith('notes_completed'), missions: topicsWith('mission_completed'), best: bestByTopic(student.quiz_attempts.filter(inside)) }
      }
      return {
        classIds,
        xp: student.xp_transactions.reduce((sum, row) => sum + row.xp_earned, 0),
        ...work(classIds),
        byClass: Object.fromEntries(classIds.map((id) => [id, work([id])])),
      }
    }),
  }
}

const mean = (values) => (values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null)
const show = (percent) => (percent === null ? '–' : `${percent}%`)

// Completion of 'notes' or 'missions' by these students across these topics.
function completion(students, topics, kind) {
  const possible = students.length * topics.length
  const done = students.reduce((sum, student) => sum + topics.filter((topic) => student[kind].includes(topic.id)).length, 0)
  return { done, percent: possible ? Math.round((done / possible) * 100) : null }
}

// Average of each student's best score, for quizzes that were taken.
function quizResults(students, topics) {
  const scores = students.flatMap((student) =>
    topics.filter((topic) => student.best[topic.id]).map((topic) => percentOf(student.best[topic.id])))
  return { count: scores.length, percent: mean(scores) }
}

function TopicBars({ title, rows }) {
  return (
    <section className="analytics-panel">
      <h3>{title}</h3>
      <ul>
        {rows.map((row) => (
          <li key={row.topic.id}>
            <div>
              <span>{row.topic.topic_number}. {row.topic.title}</span>
              <strong>{show(row.percent)}</strong>
            </div>
            <div className="analytics-track" aria-hidden="true"><span style={{ width: `${row.percent ?? 0}%` }}></span></div>
            <small>{row.detail}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Report({ data, classId }) {
  const { classes, topics } = data
  const inClass = (id) => data.students.filter((student) => student.classIds.includes(id)).map((student) => ({ ...student, ...student.byClass[id] }))
  const enrolled = data.students.filter((student) => classes.some((item) => student.classIds.includes(item.id)))
  const students = classId ? inClass(classId) : enrolled
  const waiting = data.students.length - enrolled.length

  const notes = completion(students, topics, 'notes')
  const missions = completion(students, topics, 'missions')
  const quizzes = quizResults(students, topics)

  const completionRows = (kind) => topics.map((topic) => {
    const { done, percent } = completion(students, [topic], kind)
    return { topic, percent, detail: `${done} of ${students.length} students` }
  })
  const quizRows = topics.map((topic) => {
    const { count, percent } = quizResults(students, [topic])
    return { topic, percent, detail: count ? `${count} student${count === 1 ? '' : 's'} took this quiz` : 'No attempts yet' }
  })

  return (
    <>
      <dl className="analytics-stats">
        <div>
          <dt>Students enrolled</dt>
          <dd>{students.length}</dd>
          <small>{classId ? 'In this class' : waiting > 0 ? `${waiting} more not enrolled in an active class` : 'In active classes'}</small>
        </div>
        <div>
          <dt>Notes completed</dt>
          <dd>{show(notes.percent)}</dd>
          <small>{notes.done} of {students.length * topics.length} topic notes</small>
        </div>
        <div>
          <dt>Case studies completed</dt>
          <dd>{show(missions.percent)}</dd>
          <small>{missions.done} of {students.length * topics.length} case studies</small>
        </div>
        <div>
          <dt>Average quiz score</dt>
          <dd>{show(quizzes.percent)}</dd>
          <small>Best scores from {quizzes.count} quiz{quizzes.count === 1 ? '' : 'zes'} taken</small>
        </div>
      </dl>

      <h2 className="admin-section-title">Results by Chapter</h2>
      <div className="analytics-panels">
        <TopicBars title="Average best quiz score" rows={quizRows} />
        <TopicBars title="Notes completed" rows={completionRows('notes')} />
        <TopicBars title="Case studies completed" rows={completionRows('missions')} />
      </div>

      {!classId && (
        <>
          <h2 className="admin-section-title">Compare Classes</h2>
          <div className="class-table-wrap">
            <table className="class-table">
              <thead>
                <tr>
                  <th>Class</th><th>Students</th><th>Notes completed</th><th>Case studies completed</th>
                  <th>Average quiz score</th><th>Average XP</th>
                </tr>
              </thead>
              <tbody>
                {classes.map((item) => {
                  const members = inClass(item.id)
                  return (
                    <tr key={item.id}>
                      <td><strong>{item.class_name}</strong></td>
                      <td>{members.length}</td>
                      <td>{show(completion(members, topics, 'notes').percent)}</td>
                      <td>{show(completion(members, topics, 'missions').percent)}</td>
                      <td>{show(quizResults(members, topics).percent)}</td>
                      <td>{mean(members.map((student) => student.xp)) ?? '–'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}

export default function Analytics() {
  const [data, setData] = useState(null)
  const [classId, setClassId] = useState('')

  useEffect(() => {
    let mounted = true
    fetchAnalytics().then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">ADMIN PORTAL</span>
          <h1>Learning Analytics</h1>
          <p>See how classes are progressing and which chapters need more support.</p>
        </div>
      </header>

      {!data && <p className="class-empty">Loading analytics...</p>}
      {data?.error && (
        <div className="class-message error" role="alert">Could not load analytics: {data.error.message}</div>
      )}

      {data?.students && (
        <>
          <div className="class-toolbar">
            <label htmlFor="analytics-class"><strong>Class</strong></label>
            <select id="analytics-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">All classes</option>
              {data.classes.map((item) => <option key={item.id} value={item.id}>{item.class_name}</option>)}
            </select>
          </div>
          <Report data={data} classId={classId} />
        </>
      )}
    </>
  )
}
