import { classesOf, GROUP_COLUMNS, groupOf, percentText, STATUS } from './lib/reports'
import { Bars, Section } from './ReportCharts'

// The same percentages for every class or for every lecturer: a graph for each activity, and one table.
function Compare({ icon, title, note, first, rows }) {
  const shown = rows.filter((row) => row.group.students > 0)
  return (
    <Section icon={icon} title={title}>
      {note && <p className="class-hint">{note}</p>}
      {shown.length > 0 && (
        <div className="report-charts">
          {GROUP_COLUMNS.filter(([key]) => shown.some((row) => row.group[key] !== null)).map(([key, name]) => (
            <Bars key={key} title={key === 'quiz' ? 'Average best quiz score' : key === 'tests' ? 'Average test score' : `${name}: completed`} rows={shown.map((row) => ({ name: row.name, own: true, value: row.group[key] }))} />
          ))}
        </div>
      )}
      <div className="class-table-wrap">
        <table className="class-table">
          <thead><tr>{first.map((name) => <th key={name}>{name}</th>)}<th>Students</th>{GROUP_COLUMNS.map(([key, name]) => <th key={key}>{name}</th>)}<th>Average XP</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td translate="no"><strong>{row.name}</strong></td>{row.cells}
                <td>{row.group.students}</td>{GROUP_COLUMNS.map(([key]) => <td key={key}>{percentText(row.group[key])}</td>)}<td>{row.group.xp ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

export function ClassesReport({ classes, totals }) {
  return (
    <Compare icon="🏫" title="Compare Classes" first={['Class', 'Lecturer', 'Status']} rows={classes.map((item) => ({
      id: item.id, name: item.name, group: groupOf([item], totals),
      cells: <><td translate="no">{item.lecturers.map(({ name }) => name).join(', ') || '–'}</td><td>{STATUS[item.status]}</td></>,
    }))} />
  )
}

export function LecturersReport({ lecturers, classes, totals }) {
  return (
    <Compare icon="👩‍🏫" title="Lecturers" note="The results of all students in the classes of each lecturer." first={['Lecturer', 'Staff ID', 'Classes']} rows={lecturers.map((lecturer) => {
      const own = classesOf(classes, lecturer.id)
      return { id: lecturer.id, name: lecturer.name, group: groupOf(own, totals), cells: <><td translate="no">{lecturer.number || '–'}</td><td>{own.length}</td></> }
    })} />
  )
}
