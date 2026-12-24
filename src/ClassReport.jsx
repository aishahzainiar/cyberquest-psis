import { bandsOf, GENDER, growthOf, lastOf, logOf, logOfAll, mean, pathOf, percentText, sum, when } from './lib/reports'
import TestGrowth from './TestGrowth'
import TestCompare from './TestCompare'
import { Bars, Columns, Pairs, Section, Stats } from './ReportCharts'

const HELP = 50 // percent
const LOG_ROWS = 200 // on the page: the file for Excel has every row

// The first two cells of every table of students.
function Who({ student }) {
  return (
    <>
      <td translate="no"><strong>{student.name}</strong><small className="report-email">{student.email}</small></td>
      <td translate="no">{student.number || '–'}</td>
    </>
  )
}

const Times = ({ start, end }) => [['Started', start], ['Finished', end]].filter(([, at]) => at)
  .map(([word, at]) => <small className="report-time" key={word}>{word} <span translate="no">{when(at)}</span></small>)

function Names({ label, students }) {
  if (students.length === 0) return null
  return <li>{label} <strong translate="no">{students.map((student) => student.name).join(', ')}</strong></li>
}

// What the numbers say, in words.
function Findings({ result }) {
  const { activity, columns, rows } = result
  const known = columns.filter((column) => column.percent !== null)
  const ranked = [...known].sort((a, b) => b.percent - a.percent)
  const [best, last] = [ranked[0], ranked.at(-1)]
  const idle = rows.filter((row) => (activity.score ? row.percent === null : row.total === 0)).map((row) => row.student)
  return (
    <div className="report-findings">
      <h3>What the numbers say</h3>
      <ul>
        {best && best.percent > last.percent && (
          <>
            <li>Highest: <strong>{best.title}</strong> <span>({best.percent}%)</span></li>
            <li>Lowest: <strong>{last.title}</strong> <span>({last.percent}%)</span></li>
          </>
        )}
        {best && best.percent === last.percent && <li>{`All parts have the same result: ${best.percent}%.`}</li>}
        <Names label="Not started yet:" students={idle} />
        {idle.length === 0 && <li>Every student has started.</li>}
      </ul>
    </div>
  )
}

function ActivityTable({ result }) {
  const { activity, columns, rows, most } = result
  const cell = (value) => (activity.done ? <span role="img" aria-label={value ? 'Completed' : 'Not completed'}>{value ? '✅' : '–'}</span>
    : value === null ? '–' : activity.score ? `${value}%` : value || '–')
  return (
    <div className="class-table-wrap">
      <table className="class-table">
        <thead>
          <tr>
            <th>Name</th><th>Student ID</th>
            {columns.map((column) => <th key={column.name}>{activity.done || activity.score ? column.name : `${column.name} (of ${column.most})`}</th>)}
            <th>{activity.score ? 'Average' : `Total (of ${most})`}</th>
            {!activity.score && <th>%</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ student, values, times, total, percent }) => (
            <tr key={student.id}>
              <Who student={student} />
              {values.map((value, i) => <td key={i}>{cell(value)}<Times {...times[i]} /></td>)}
              <td><strong>{activity.score ? percentText(percent) : total}</strong></td>
              {!activity.score && <td>{percentText(percent)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// One activity: the numbers of the class, two graphs, what they say, and every student.
export function ActivityReport({ result, classId, onChanged }) {
  const { activity, columns, rows, percent } = result
  const tests = activity.id === 'tests'
  if (columns.length === 0) {
    return <Section icon={activity.icon} title={activity.title}><p>{activity.id === 'sims' ? 'No simulator lab is open for this class.' : 'There is nothing to report yet.'}</p></Section>
  }
  const finished = rows.filter((row) => (activity.score ? row.values.every((value) => value !== null) : row.percent === 100)).length
  const started = rows.filter((row) => (activity.score ? row.percent !== null : row.total > 0)).length
  return (
    <Section icon={activity.icon} title={activity.title}>
      <Stats items={[
        [tests ? 'Average test score' : activity.score ? 'Average best score' : 'Class progress', percentText(percent)],
        ['Students who have started', started, `of ${rows.length}`],
        [tests ? 'Took every test' : activity.score ? 'Took every quiz' : 'Finished everything', finished, `of ${rows.length}`],
      ]} />
      <div className="report-charts">
        <Bars
          title={tests ? 'Average score of each test' : activity.score ? 'Average best score of each chapter' : activity.id === 'sims' ? 'Progress for each tool' : 'Progress for each chapter'}
          rows={columns.map((column) => ({
            name: column.title, value: column.percent,
            detail: tests ? `${column.taken} of ${rows.length} students took this test` : activity.score ? `${column.taken} of ${rows.length} students took this quiz` : activity.done ? `${column.count} of ${rows.length} students` : undefined,
          }))}
        />
        <Columns title={activity.score ? 'Students by average score' : 'Students by progress'} rows={bandsOf(result)} />
      </div>
      <Findings result={result} />
      <ActivityTable result={result} />
      {tests && <TestCompare students={rows.map((row) => row.student)} classId={classId} onChanged={onChanged} />}
    </Section>
  )
}

export function XpReport({ students }) {
  const ranked = [...students].sort((a, b) => b.xp - a.xp)
  const top = ranked.slice(0, 10)
  return (
    <Section icon="⭐" title="XP and badges">
      <Stats items={[
        ['Average XP', mean(students.map((student) => student.xp)) ?? '–'],
        ['Highest XP', ranked[0]?.xp ?? '–'],
        ['Badges unlocked', sum(students.map((student) => student.badges.length))],
      ]} />
      <Bars title={ranked.length > top.length ? 'The 10 students with the most XP' : 'XP of each student'} max={ranked[0]?.xp} show={(value) => value}
        rows={top.map((student) => ({ name: student.name, own: true, value: student.xp }))} />
      <p className="class-hint">XP and badges stay with a student, so they can also come from an earlier class.</p>
      <div className="class-table-wrap">
        <table className="class-table">
          <thead><tr><th>Name</th><th>Student ID</th><th>XP</th><th>Badges</th></tr></thead>
          <tbody>
            {ranked.map((student) => (
              <tr key={student.id}>
                <Who student={student} />
                <td>{student.xp}</td><td>{student.badges.join(', ') || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

const AGES = [['Up to 17', 0, 17], ['18–20', 18, 20], ['21–23', 21, 23], ['24 and over', 24, 200]]

// Who is in the class.
export function StudentList({ students }) {
  const count = (gender) => students.filter((student) => student.gender === gender).length
  const ages = students.map((student) => student.age).filter(Boolean)
  const missing = students.filter((student) => !student.gender || !student.age).length
  return (
    <Section icon="🪪" title="Student list">
      <Stats items={[['Students', students.length], ['Female', count('female')], ['Male', count('male')], ['Average age', mean(ages) ?? '–']]} />
      <div className="report-charts">
        <Bars title="Students by gender" max={students.length} show={(value) => value}
          rows={[...Object.entries(GENDER).map(([id, name]) => ({ name, value: count(id) })), { name: 'Not given yet', value: students.filter((student) => !student.gender).length }]} />
        <Columns title="Students by age" rows={[
          ...AGES.map(([name, from, to]) => ({ name, value: ages.filter((age) => age >= from && age <= to).length })),
          { name: 'Not given yet', value: students.length - ages.length },
        ]} />
      </div>
      {missing > 0 && <p className="class-hint">{`Gender and age are not filled in yet by ${missing} student${missing === 1 ? '' : 's'}. The website asks them at their next login.`}</p>}
      <div className="class-table-wrap">
        <table className="class-table">
          <thead><tr><th>Name</th><th>Student ID</th><th>Gender</th><th>Age</th><th>Last activity</th></tr></thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <Who student={student} />
                <td>{GENDER[student.gender] ?? '–'}</td><td>{student.age ?? '–'}</td><td translate="no">{when(lastOf(student))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

// One row for every attempt. names: with the student. classes: with the class.
export function AttemptTable({ list, names, classes }) {
  return (
    <div className="class-table-wrap">
      <table className="class-table">
        <thead><tr><th>Started</th><th>Finished</th>{names && <><th>Name</th><th>Student ID</th></>}<th>Activity</th><th>Chapter</th><th>Details</th><th>Attempt</th><th>Result</th>{classes && <th>Class</th>}</tr></thead>
        <tbody>
          {list.map((entry, i) => (
            <tr key={i}>
              <td className="attempt-time" translate="no">{when(entry.start)}</td><td className="attempt-time" translate="no">{when(entry.end)}</td>
              {names && <Who student={entry.student} />}
              <td>{entry.activity.icon} {entry.activity.name}</td><td>{entry.chapter ?? '–'}</td><td>{entry.name}</td><td>{entry.number}</td><td>{entry.result}</td>
              {classes && <td translate="no">{entry.student.name || '–'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// What was done and when, newest first. student: only this one, without the names.
export function ActivityLog({ students, student }) {
  const list = student ? logOf(student) : logOfAll(students)
  const shown = student ? list : list.slice(0, LOG_ROWS)
  return (
    <Section icon="🕒" title="Activity log">
      <p className="class-hint">Every attempt has its own row, also when it was not finished. Surveys are not in this list, because their answers are private.</p>
      {shown.length < list.length && <p className="class-hint">{`These are the newest ${shown.length} of ${list.length} activities. The Excel file has all of them.`}</p>}
      {list.length === 0 ? <p>No activity yet.</p> : (
        <AttemptTable list={shown} names={!student} />
      )}
    </Section>
  )
}

// The first page of the whole report.
export function Overview({ data, results }) {
  const paths = data.students.map((student, i) => ({ student, path: pathOf(student, data.topics), quiz: results.quiz.rows[i].percent }))
  const help = paths.filter(({ path, quiz }) => path < HELP || (quiz !== null && quiz < HELP)).sort((a, b) => a.path - b.path)
  return (
    <Section icon="📊" title="Overview">
      <Stats items={[
        ['Students', data.students.length],
        ['Learning path completed', percentText(mean(paths.map(({ path }) => path)))],
        ['Average best quiz score', percentText(results.quiz.percent)],
        ['Average XP', mean(data.students.map((student) => student.xp)) ?? '–'],
      ]} />
      <Bars title="Class result for each activity" rows={Object.values(results).filter(({ columns }) => columns.length > 0)
        .map(({ activity, percent }) => ({ name: `${activity.icon} ${activity.name}`, value: percent, detail: activity.score ? 'Average best score' : 'Completed by the class' }))} />
      <h3>Students who may need help</h3>
      <p className="class-hint">{`Less than ${HELP}% of the learning path (notes, case studies and quizzes), or an average quiz score below ${HELP}%.`}</p>
      {help.length === 0 ? <p>Nobody. Every student is above these numbers. 🎉</p> : (
        <div className="class-table-wrap">
          <table className="class-table">
            <thead><tr><th>Name</th><th>Student ID</th><th>Learning path</th><th>Average quiz score</th></tr></thead>
            <tbody>{help.map(({ student, path, quiz }) => (
              <tr key={student.id}><Who student={student} /><td>{path}%</td><td>{percentText(quiz)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

// Everything about one student, next to the class.
export function StudentReport({ student, data, results }) {
  const growth = growthOf(student)
  const parts = Object.values(results).filter(({ columns }) => columns.length > 0)
  const mine = (result) => result.rows.find((row) => row.student.id === student.id)
  const chapters = parts.filter(({ activity }) => activity.id !== 'sims' && activity.id !== 'tests')
  const show = ({ activity }, value, most) => (activity.done ? (value ? '✅' : '–') : activity.score ? percentText(value) : `${value} of ${most}`)
  return (
    <>
      <Section icon="🎓" title="Student results">
        <Stats items={[
          ['Learning path completed', percentText(pathOf(student, data.topics))],
          ['Average best quiz score', percentText(mine(results.quiz).percent)],
          ['XP', student.xp],
          ['Badges', student.badges.length, student.badges.join(', ')],
        ]} />
        <Pairs title="This student and the class" names={['Student', 'Class']}
          rows={parts.map((result) => ({ name: `${result.activity.icon} ${result.activity.name}`, values: [mine(result).percent, result.percent] }))} />
        <div className="class-table-wrap">
          <table className="class-table">
            <thead><tr><th>Chapter</th>{chapters.map(({ activity }) => <th key={activity.id}>{activity.name}</th>)}<th>Quiz attempts</th></tr></thead>
            <tbody>
              {data.topics.map(({ number, title }) => (
                <tr key={number}>
                  <td><strong>{`Chapter ${number}`}</strong><small>{title}</small></td>
                  {chapters.map((result) => {
                    const i = result.columns.findIndex((column) => column.name === `Chapter ${number}`)
                    return <td key={result.activity.id}>{i < 0 ? '–' : <>{show(result, mine(result).values[i], result.columns[i].most)}<Times {...mine(result).times[i]} /></>}</td>
                  })}
                  <td>{student.quiz[number]?.attempts ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      {results.tests.columns.length > 0 && (
        <Section icon="🏆" title="Test results">
          {growth && <TestGrowth pre={growth.pre} post={growth.post} someone />}
          <div className="class-table-wrap">
            <table className="class-table">
              <thead><tr><th>Test</th><th>Result</th><th>Attempts</th></tr></thead>
              <tbody>
                {results.tests.columns.map(({ key, name }, i) => (
                  <tr key={key}>
                    <td><strong>{name}</strong></td>
                    <td>{percentText(mine(results.tests).values[i])}<Times {...mine(results.tests).times[i]} /></td>
                    <td>{student.tests?.[key]?.attempts ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
      <ActivityLog student={student} />
    </>
  )
}
