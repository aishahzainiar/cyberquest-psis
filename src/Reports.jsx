import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { ACTIVITIES, activityRows, classesOf, classRows, fetchReport, GENDER, lecturerRows, logOf, logOfAll, logRows, measureAll, STATUS, studentRows, surveyRows, wholeRows, xpRows } from './lib/reports'
import { t } from './lang'
import { ActivityLog, ActivityReport, Overview, StudentList, StudentReport, XpReport } from './ClassReport'
import { ClassesReport, LecturersReport } from './GroupReport'
import ReportFrame from './ReportFrame'
import SurveyReport from './SurveyReport'
import './App.css'
import './ManageClasses.css'
import './Survey.css'
import './Reports.css'

const CLASS_REPORTS = [
  ['all', '📑 Whole Report'],
  ...ACTIVITIES.map(({ id, icon, name }) => [id, `${icon} ${name}`]),
  ['xp', '⭐ XP and badges'],
  ['surveys', '📋 Pre and Post Surveys'],
  ['students', '🪪 Student List'],
  ['log', '🕒 Activity Log'],
  ['student', '🎓 One Student'],
]

function Choices({ list, chosen, onChoose }) {
  return (
    <div className="class-actions report-choices" role="group" aria-label="Report">
      {list.map(([id, name]) => <button type="button" className="class-btn" key={id} aria-pressed={id === chosen} onClick={() => onChoose(id)}>{name}</button>)}
    </div>
  )
}

const failed = (error) => <div className="class-message error" role="alert">{error}</div>

// The reports of one class.
function OneClass({ item, report, studentId, choose }) {
  const [loaded, setLoaded] = useState(null)
  const [round, setRound] = useState(0) // the report is read again after a change

  useEffect(() => {
    let mounted = true
    Promise.all([fetchReport('class_report', { p_class: item.id }), fetchReport('survey_report', { p_class: item.id })])
      .then(([work, surveys]) => { if (mounted) setLoaded({ work, surveys }) })
    return () => { mounted = false }
  }, [item.id, round])

  const data = loaded?.work.data
  const results = useMemo(() => (data?.students.every(({ attempts }) => attempts) ? measureAll(data) : null), [data])
  const chosen = CLASS_REPORTS.some(([id]) => id === report) ? report : 'all'
  const bar = <Choices list={CLASS_REPORTS} chosen={chosen} onChoose={(id) => choose({ report: id })} />
  if (!loaded) return <>{bar}<p className="class-empty">Loading the report...</p></>
  if (loaded.work.error) return <>{bar}{failed(loaded.work.error)}</>
  if (data.students.some(({ attempts }) => !attempts)) return <>{bar}{failed('The reports have a new version. Run the new supabase/reports.sql in Supabase.')}</>
  if (data.students.length === 0) return <>{bar}<p className="class-empty">No students are enrolled in this class yet.</p></>

  const { surveys } = loaded
  const reload = () => setRound(round + 1)
  const student = data.students.find(({ id }) => id === studentId) ?? data.students[0]
  const activity = ACTIVITIES.find(({ id }) => id === chosen)
  const [title, rows, body] = {
    all: ['Whole class report', () => wholeRows(data, results), () => (
      <>
        <Overview data={data} results={results} />
        <StudentList students={data.students} />
        {ACTIVITIES.map(({ id }) => <ActivityReport key={id} result={results[id]} classId={item.id} onChanged={reload} />)}
        <XpReport students={data.students} />
        <SurveyReport surveys={surveys} />
      </>
    )],
    xp: ['XP and badges', () => xpRows(data.students), () => <XpReport students={data.students} />],
    surveys: ['Pre-survey and post-survey', () => surveyRows(surveys.data?.chapters ?? []), () => <SurveyReport surveys={surveys} />],
    students: ['Student list', () => studentRows(data.students), () => <StudentList students={data.students} />],
    log: ['Activity log', () => logRows(logOfAll(data.students)), () => <ActivityLog students={data.students} />],
    student: ['Student report', () => {
      const [head, ...all] = wholeRows(data, results)
      const row = all[data.students.indexOf(student)]
      return [...head.map((name, i) => [name, row[i]]), [], ...logRows(logOf(student))]
    }, () => <StudentReport student={student} data={data} results={results} />],
  }[chosen] ?? [activity.title, () => activityRows(results[chosen]), () => <ActivityReport result={results[chosen]} classId={item.id} onChanged={reload} />]

  return (
    <>
      {bar}
      {chosen === 'student' && (
        <div className="class-toolbar">
          <label htmlFor="report-student"><strong>Student</strong></label>
          <select id="report-student" translate="no" value={student.id} onChange={(e) => choose({ student: e.target.value })}>
            {data.students.map(({ id, name, number }) => <option key={id} value={id}>{name}{number && ` (${number})`}</option>)}
          </select>
        </div>
      )}
      <ReportFrame
        title={title} at={loaded.work.at} rows={rows} file={[item.name, chosen === 'student' ? student.name : chosen]}
        lines={[
          ['Student', chosen === 'student' && [student.name, student.number].filter(Boolean).join(' · '), true],
          ['Email', chosen === 'student' && student.email, true],
          ['Gender', chosen === 'student' && GENDER[student.gender]],
          ['Age', chosen === 'student' && student.age && String(student.age), true],
          ['Class', item.name, true],
          ['Lecturer', item.lecturers.map(({ name }) => name).join(', '), true],
          ['Status', STATUS[item.status]],
        ]}
      >
        {body()}
      </ReportFrame>
    </>
  )
}

// The reports of many classes: all of them, or those of one lecturer.
function ManyClasses({ classes, lecturer, overview, admin, report, choose }) {
  const everything = admin && !lecturer
  const [surveys, setSurveys] = useState(null)

  useEffect(() => {
    if (!everything) return undefined
    let mounted = true
    fetchReport('survey_report', { p_class: null }).then((result) => { if (mounted) setSurveys(result) })
    return () => { mounted = false }
  }, [everything])

  const list = everything ? [['all', '📑 Whole Report'], ['classes', '🏫 Compare Classes'], ['lecturers', '👩‍🏫 Lecturers'], ['surveys', '📋 Pre and Post Surveys']] : [['classes', '🏫 Compare Classes']]
  const chosen = list.some(([id]) => id === report) ? report : list[0][0]
  const totals = overview.data
  const shownClasses = <ClassesReport classes={classes} totals={totals} />
  const shownLecturers = <LecturersReport lecturers={totals.lecturers} classes={totals.classes} totals={totals} />
  const shownSurveys = surveys ? <SurveyReport surveys={surveys} /> : <p>Loading the surveys...</p>
  const [title, rows, body] = {
    all: ['Whole report of all classes', () => [...classRows(classes, totals), [], ...lecturerRows(totals.lecturers, totals.classes, totals), [], ...surveyRows(surveys?.data?.chapters ?? [])], <>{shownClasses}{shownLecturers}{shownSurveys}</>],
    classes: ['Class report', () => classRows(classes, totals), shownClasses],
    lecturers: ['Lecturer report', () => lecturerRows(totals.lecturers, totals.classes, totals), shownLecturers],
    surveys: ['Pre-survey and post-survey', () => surveyRows(surveys?.data?.chapters ?? []), shownSurveys],
  }[chosen]

  return (
    <>
      <Choices list={list} chosen={chosen} onChoose={(id) => choose({ report: id })} />
      <ReportFrame title={title} at={overview.at} rows={rows} file={[lecturer?.name ?? 'all classes', chosen]} lines={[['Lecturer', lecturer?.name, true], ['Classes', String(classes.length)]]}>{body}</ReportFrame>
    </>
  )
}

export default function Reports() {
  const { profile } = useOutletContext()
  const admin = profile.role === 'admin'
  const [params, setParams] = useSearchParams()
  const [overview, setOverview] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchReport('report_classes').then((result) => { if (mounted) setOverview(result) })
    return () => { mounted = false }
  }, [])

  // The choices are in the address, so a report can be opened again.
  const choose = (values) => setParams((old) => {
    const next = new URLSearchParams(old)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    return next
  }, { replace: true })

  const lecturer = admin ? overview?.data?.lecturers.find(({ id }) => id === params.get('lecturer')) : null
  const classes = overview?.data ? (lecturer ? classesOf(overview.data.classes, lecturer.id) : overview.data.classes) : []
  // A lecturer starts with a class, an admin with all classes.
  const wanted = params.get('class') ?? (admin ? 'all' : classes[0]?.id)
  const item = classes.find(({ id }) => id === wanted)
  const report = params.get('report') ?? 'all'

  return (
    <div className="reports">
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{admin ? 'ADMIN PORTAL' : 'LECTURER PORTAL'}</span>
          <h1>Reports 📑</h1>
          <p>See the results with graphs, and download them as a PDF or for Excel.</p>
        </div>
      </header>

      {!overview && <p className="class-empty">Loading the reports...</p>}
      {overview?.error && failed(overview.error)}
      {overview?.data && overview.data.classes.length === 0 && (
        <p className="class-empty">No classes yet. <Link className="board-link" to={`/${profile.role}/classes`}>Create your first class</Link></p>
      )}
      {overview?.data?.classes.length > 0 && (
        <>
          <div className="class-toolbar">
            {admin && (
              <>
                <label htmlFor="report-lecturer"><strong>Lecturer</strong></label>
                <select id="report-lecturer" translate="no" value={lecturer?.id ?? ''} onChange={(e) => choose({ lecturer: e.target.value, class: '', student: '' })}>
                  <option value="">{t('All lecturers')}</option>
                  {overview.data.lecturers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </>
            )}
            <label htmlFor="report-class"><strong>Class</strong></label>
            <select id="report-class" translate="no" value={item?.id ?? 'all'} onChange={(e) => choose({ class: e.target.value, student: '' })}>
              <option value="all">{t('All classes')}</option>
              {classes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          {item
            ? <OneClass key={item.id} item={item} report={report} studentId={params.get('student')} choose={choose} />
            : <ManyClasses classes={classes} lecturer={lecturer} overview={overview} admin={admin} report={report} choose={choose} />}
        </>
      )}
    </div>
  )
}
