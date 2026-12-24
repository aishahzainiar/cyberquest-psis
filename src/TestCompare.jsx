import { useState } from 'react'
import { growthOf, mean, percentText, share, sum } from './lib/reports'
import { allowTestAgain } from './lib/tests'
import { Pairs, Stats } from './ReportCharts'
import { ask } from './lang'

const points = (change) => `${change > 0 ? '+' : ''}${change}`

// One test of one student. The lecturer can open it once more.
function Taken({ test, name, result, student, classId, onChanged, onError }) {
  const [busy, setBusy] = useState(false)
  if (!result) return <td>–</td>

  async function open() {
    if (!ask(`Let this student take the ${name} once more? The new result will count.`)) return
    setBusy(true)
    const { error } = await allowTestAgain(test, student.id, classId)
    onError(error)
    if (!error) onChanged()
    setBusy(false)
  }

  return (
    <td>
      {result.percent}%
      {result.again
        ? <small>Opened again</small>
        : <button type="button" className="class-btn report-again" disabled={busy} aria-label={`Let this student take the ${name} again`} onClick={open}>↻ Open again</button>}
    </td>
  )
}

// What the class has learned: the pre-test next to the post-test. Both have the same questions.
export default function TestCompare({ students, classId, onChanged }) {
  const [error, setError] = useState('')
  const both = students.map(growthOf).filter(Boolean)
  const chapters = [...new Set(both.flatMap(({ post }) => Object.keys(post.parts)))]
  const average = (key, number) => share(sum(both.map((item) => item[key].parts[number]?.score ?? 0)), sum(both.map((item) => item[key].parts[number]?.max ?? 0)))
  const change = mean(both.map((item) => item.change))
  return (
    <div className="test-compare">
      <h3>Pre-Test and Post-Test</h3>
      <p className="class-hint">Both tests have the same questions, so the change shows what the class has learned. The averages count only the students who took both.</p>
      <Stats items={[
        ['Took both tests', both.length, `of ${students.length}`],
        ['Average Pre-Test', percentText(mean(both.map(({ pre }) => pre.percent)))],
        ['Average Post-Test', percentText(mean(both.map(({ post }) => post.percent)))],
        ['Average change', change === null ? '–' : `${points(change)} points`],
      ]} />
      {both.length > 0 && (
        <Pairs title="Average of each chapter" names={['Pre-Test', 'Post-Test']}
          rows={chapters.map((number) => ({ name: `Chapter ${number}`, values: [average('pre', number), average('post', number)] }))} />
      )}
      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-table-wrap">
        <table className="class-table">
          <thead><tr><th>Name</th><th>Student ID</th><th>Pre-Test</th><th>Post-Test</th><th>Difference</th></tr></thead>
          <tbody>
            {students.map((student) => {
              const growth = growthOf(student)
              const shared = { student, classId, onChanged, onError: setError }
              return (
                <tr key={student.id}>
                  <td translate="no"><strong>{student.name}</strong></td>
                  <td translate="no">{student.number || '–'}</td>
                  <Taken test="pre" name="Pre-Test" result={student.tests?.pre} {...shared} />
                  <Taken test="post" name="Post-Test" result={student.tests?.post} {...shared} />
                  <td><strong>{growth ? points(growth.change) : '–'}</strong></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
