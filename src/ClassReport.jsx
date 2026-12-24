import { bandsOf, mean, pathOf, percentText, sum } from './lib/reports'
import { Bars, Columns, Pairs, Section, Stats } from './ReportCharts'

const HELP = 50 // percent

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
          {rows.map(({ student, values, total, percent }) => (
            <tr key={student.id}>
              <td translate="no"><strong>{student.name}</strong></td><td translate="no">{student.number || '–'}</td>
              {values.map((value, i) => <td key={i}>{cell(value)}</td>)}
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
export function ActivityReport({ result }) {
  const { activity, columns, rows, percent } = result
  if (columns.length === 0) {
    return <Section icon={activity.icon} title={activity.title}><p>{activity.id === 'sims' ? 'No simulator lab is open for this class.' : 'There is nothing to report yet.'}</p></Section>
  }
  const finished = rows.filter((row) => (activity.score ? row.values.every((value) => value !== null) : row.percent === 100)).length
  const started = rows.filter((row) => (activity.score ? row.percent !== null : row.total > 0)).length
  return (
    <Section icon={activity.icon} title={activity.title}>
      <Stats items={[
        [activity.score ? 'Average best score' : 'Class progress', percentText(percent)],
        ['Students who have started', started, `of ${rows.length}`],
        [activity.score ? 'Took every quiz' : 'Finished everything', finished, `of ${rows.length}`],
      ]} />
      <div className="report-charts">
        <Bars
          title={activity.score ? 'Average best score of each chapter' : activity.id === 'sims' ? 'Progress for each tool' : 'Progress for each chapter'}
          rows={columns.map((column) => ({
            name: column.title, value: column.percent,
            detail: activity.score ? `${column.taken} of ${rows.length} students took this quiz` : activity.done ? `${column.count} of ${rows.length} students` : undefined,
          }))}
        />
        <Columns title={activity.score ? 'Students by average score' : 'Students by progress'} rows={bandsOf(result)} />
      </div>
      <Findings result={result} />
      <ActivityTable result={result} />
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
                <td translate="no"><strong>{student.name}</strong></td><td translate="no">{student.number || '–'}</td>
                <td>{student.xp}</td><td>{student.badges.join(', ') || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
              <tr key={student.id}><td translate="no"><strong>{student.name}</strong></td><td translate="no">{student.number || '–'}</td><td>{path}%</td><td>{percentText(quiz)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

// Everything about one student, next to the class.
export function StudentReport({ student, data, results }) {
  const parts = Object.values(results).filter(({ columns }) => columns.length > 0)
  const mine = (result) => result.rows.find((row) => row.student.id === student.id)
  const chapters = parts.filter(({ activity }) => activity.id !== 'sims')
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
                    return <td key={result.activity.id}>{i < 0 ? '–' : show(result, mine(result).values[i], result.columns[i].most)}</td>
                  })}
                  <td>{student.quiz[number]?.attempts ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  )
}
