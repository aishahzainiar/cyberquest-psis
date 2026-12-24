import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { bestByTopic, percentOf } from './lib/quizAttempts'
import { ALL_GAMES } from './games'
import { chapterOf } from './syllabus'
import { MODES } from './simTools'
import './App.css'
import './ManageClasses.css'
import './Student.css'

// The database has no practice for each class yet.
const RUN_AGAIN = 'Run the new supabase/class_sessions.sql in Supabase first.'
const workKey = (row) => `${row.class_id} ${row.student_id}`

// The best stars of every student in every class, for each game. A game that is not in the database
// yet has no scores, and the rest of the dashboard still works.
async function fetchGameScores() {
  const results = await Promise.all(ALL_GAMES.map((game) => (game.id === 'summit'
    ? supabase.from('summit_scores').select('class_id, student_id, best_stars')
    : supabase.from('cyber_game_scores').select('class_id, student_id, best_stars').eq('game_id', game.id))))
  if (results.some(({ error }) => error?.code === '42703')) return null
  return Object.fromEntries(results.map(({ data }, i) => [
    ALL_GAMES[i].id, new Map((data ?? []).map((row) => [workKey(row), row.best_stars])),
  ]))
}

// Which students completed each lab, in which class. Read lab by lab, because one answer holds 1000 rows at most.
async function fetchLabs() {
  const { data } = await supabase.from('cyber_labs').select('id, lab_number, topic_number, title').order('lab_number')
  return Promise.all((data ?? []).map(async (lab) => {
    const { data: rows } = await supabase.from('cyber_lab_completions').select('class_id, student_id').eq('lab_id', lab.id)
    return { ...lab, completed: new Set((rows ?? []).map(workKey)) }
  }))
}

async function fetchDashboard(lecturerId) {
  const [assigned, topics, games, labs] = await Promise.all([
    supabase
      .from('lecturer_classes')
      .select(`classes(id, class_name, student_enrolments(
        profiles(id, full_name, user_id_number, role, learning_progress(class_id, topic_id, notes_completed, mission_completed),
          quiz_attempts(class_id, topic_id, status, score, max_score),
          xp_transactions(xp_earned), student_achievements(achievements(badge_name, badge_order)))
      ))`)
      .eq('lecturer_id', lecturerId),
    supabase.from('topics').select('id, topic_number, title').eq('is_active', true).order('topic_number'),
    fetchGameScores(),
    fetchLabs(),
  ])
  const error = assigned.error || topics.error
  if (error) return { error: error.code === '42703' ? { message: 'Run supabase/class_sessions.sql in Supabase first.' } : error }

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
          key: workKey({ class_id: item.id, student_id: student.id }),
          games: Object.fromEntries(ALL_GAMES.map((game) => [
            game.id, games?.[game.id]?.get(workKey({ class_id: item.id, student_id: student.id })),
          ])),
          best: bestByTopic(student.quiz_attempts.filter((row) => row.class_id === item.id)),
          notes: student.learning_progress.filter((row) => row.notes_completed && row.class_id === item.id).map((row) => row.topic_id),
          missions: student.learning_progress.filter((row) => row.mission_completed && row.class_id === item.id).map((row) => row.topic_id),
        }))
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { classes, topics: topics.data, labs, runAgain: !games }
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
          <span>Class {kind === 'missions' ? 'case study' : 'notes'} completion · {students.length} student{students.length === 1 ? '' : 's'}</span>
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
                <th key={topic.id} title={topic.title}>Chapter {topic.topic_number}</th>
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
                <th key={topic.id} title={topic.title}>Chapter {topic.topic_number}</th>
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

function ChapterButtons({ chapters, chapter, onChange }) {
  return (
    <div className="class-actions lab-chapters" role="group" aria-label="Chapter">
      <button type="button" className="class-btn" aria-pressed={!chapter} onClick={() => onChange(0)}>All chapters</button>
      {chapters.map((number) => (
        <button type="button" className="class-btn" key={number} aria-pressed={chapter === number} onClick={() => onChange(number)}>Chapter {number}</button>
      ))}
    </div>
  )
}

// All chapters: the stars of each chapter. One chapter: the stars of its games.
function GameScores({ students }) {
  const [chapter, setChapter] = useState(0)
  const chapters = [...new Set(ALL_GAMES.map((game) => chapterOf(game.subtopic)))]
  const inChapter = (number) => ALL_GAMES.filter((game) => chapterOf(game.subtopic) === number)
  const shown = chapter ? inChapter(chapter) : ALL_GAMES
  const most = (games) => games.reduce((sum, game) => sum + game.levels * 3, 0)
  const starsOf = (student, games) => games.reduce((sum, game) => sum + (student.games[game.id] ?? 0), 0)

  return (
    <>
      <ChapterButtons chapters={chapters} chapter={chapter} onChange={setChapter} />
      <div className="class-table-wrap">
        <table className="class-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Student ID</th>
              {chapter
                ? shown.map((game) => <th key={game.id}>{game.title} (of {game.levels * 3})</th>)
                : chapters.map((number) => <th key={number}>Chapter {number} (of {most(inChapter(number))})</th>)}
              <th>Total (of {most(shown)})</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.user_id_number || '–'}</td>
                {chapter
                  ? shown.map((game) => <td key={game.id}>{student.games[game.id] ? `⭐ ${student.games[game.id]}` : '–'}</td>)
                  : chapters.map((number) => <td key={number}>⭐ {starsOf(student, inChapter(number))}</td>)}
                <td><strong>⭐ {starsOf(student, shown)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// All chapters: how many labs of each chapter are done. One chapter: which labs.
function LabProgress({ students, labs }) {
  const [chapter, setChapter] = useState(0)
  if (labs.length === 0) return <p>The labs are not in the database yet. Run the Cyber Labs SQL file first.</p>
  const chapters = [...new Set(labs.map((lab) => lab.topic_number))].sort((a, b) => a - b)
  const inChapter = (number) => labs.filter((lab) => lab.topic_number === number)
  const shown = chapter ? inChapter(chapter) : labs
  const countDone = (student, list) => list.filter((lab) => lab.completed.has(student.key)).length

  return (
    <>
      <ChapterButtons chapters={chapters} chapter={chapter} onChange={setChapter} />
      <div className="class-table-wrap">
        <table className="class-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Student ID</th>
              {chapter
                ? shown.map((lab) => <th key={lab.id}>{lab.title}</th>)
                : chapters.map((number) => <th key={number}>Chapter {number}</th>)}
              <th>Completed</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.user_id_number || '–'}</td>
                {chapter
                  ? shown.map(({ id, completed }) => (
                    <td key={id}>
                      <span role="img" aria-label={completed.has(student.key) ? 'Completed' : 'Not completed'}>{completed.has(student.key) ? '✅' : '–'}</span>
                    </td>
                  ))
                  : chapters.map((number) => <td key={number}>{countDone(student, inChapter(number))} of {inChapter(number).length}</td>)}
                <td>{countDone(student, shown)} of {shown.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// All chapters: how many questions of the Quiz Games are solved. One chapter: for each level.
function QuizGames({ students, classId }) {
  const [chapter, setChapter] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let mounted = true
    supabase.rpc('class_practice', { p_class: classId }).then((answer) => { if (mounted) setResult(answer) })
    return () => { mounted = false }
  }, [classId])

  if (!result) return <p>Loading the quiz games...</p>
  if (result.error) {
    return <div className="class-message error" role="alert">{result.error.code === 'PGRST202' ? RUN_AGAIN : result.error.message}</div>
  }
  const { levels, solved } = result.data
  if (levels.length === 0) return <p>Quiz Games are coming soon.</p>

  const chapters = [...new Set(levels.map((row) => row.topic))]
  const columns = chapter
    ? MODES.filter((mode) => levels.some((row) => row.topic === chapter && row.level === mode.id))
      .map((mode) => ({ id: mode.id, name: `${mode.icon} ${mode.name}`, topic: chapter, level: mode.id }))
    : chapters.map((number) => ({ id: number, name: `Chapter ${number}`, topic: number }))
  const inColumn = (row, column) => row.topic === column.topic && (!column.level || row.level === column.level)
  const totalOf = (column) => levels.filter((row) => inColumn(row, column)).reduce((sum, row) => sum + row.total, 0)
  const solvedBy = (student, column) => solved
    .filter((row) => row.student === student.id && inColumn(row, column)).reduce((sum, row) => sum + row.count, 0)
  const sumOf = (count) => columns.reduce((sum, column) => sum + count(column), 0)

  return (
    <>
      <p>Questions of the Quiz Games that each student has answered right.</p>
      <ChapterButtons chapters={chapters} chapter={chapter} onChange={setChapter} />
      <div className="class-table-wrap">
        <table className="class-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Student ID</th>
              {columns.map((column) => <th key={column.id}>{`${column.name} (of ${totalOf(column)})`}</th>)}
              <th>{`Total (of ${sumOf(totalOf)})`}</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td><strong>{student.full_name}</strong></td>
                <td>{student.user_id_number || '–'}</td>
                {columns.map((column) => <td key={column.id}>{solvedBy(student, column) || '–'}</td>)}
                <td><strong>{sumOf((column) => solvedBy(student, column))}</strong></td>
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
  const [params] = useSearchParams()
  const [classId, setClassId] = useState(params.get('class') ?? '')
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
        <p className="class-empty">No classes yet. <Link className="board-link" to="/lecturer/classes">Create your first class</Link></p>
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
              <option value="missions">Case study progress</option>
              <option value="quiz">Best quiz scores</option>
              <option value="practice">Quiz Games progress</option>
              <option value="labs">Lab progress</option>
              <option value="game">Game scores</option>
              <option value="xp">XP and badges</option>
            </select>
            <Link className="class-btn primary" to={`/lecturer/reports?class=${current.id}&report=${view === 'game' ? 'games' : view}`}>📑 View Report</Link>
          </div>
          {current.students.length === 0 ? (
            <p className="class-empty">No students are enrolled in this class yet.</p>
          ) : view === 'quiz' ? (
            <QuizScores students={current.students} topics={data.topics} />
          ) : view === 'practice' ? (
            <QuizGames key={current.id} classId={current.id} students={current.students} />
          ) : ['game', 'labs'].includes(view) && data.runAgain ? (
            <div className="class-message error" role="alert">{RUN_AGAIN}</div>
          ) : view === 'game' ? (
            <GameScores students={current.students} />
          ) : view === 'labs' ? (
            <LabProgress students={current.students} labs={data.labs} />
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
