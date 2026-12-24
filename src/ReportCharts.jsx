import { percentText } from './lib/reports'

// Bars from left to right, with the value behind each. rows: [{ name, value, detail, own }]. own: a name that somebody typed.
export function Bars({ title, rows, max = 100, show = percentText }) {
  return (
    <figure className="report-chart">
      <figcaption>{title}</figcaption>
      <ul className="report-bars">
        {rows.map(({ name, value, detail, own }, i) => (
          <li key={i}>
            <span><b translate={own ? 'no' : undefined}>{name}</b>{detail && <small>{detail}</small>}</span>
            <i aria-hidden="true"><b style={{ width: `${max ? ((value ?? 0) / max) * 100 : 0}%` }} /></i>
            <strong>{show(value)}</strong>
          </li>
        ))}
      </ul>
    </figure>
  )
}

// Two bars for every row, to compare. rows: [{ name, values: [first, second], own }]
export function Pairs({ title, names, rows, max = 100, show = percentText }) {
  return (
    <figure className="report-chart">
      <figcaption>{title}</figcaption>
      <p className="report-legend">{names.map((name, i) => <span key={name}><i className={i ? 'second' : ''} />{name}</span>)}</p>
      <ul className="report-bars pairs">
        {rows.map(({ name, values, own }, i) => (
          <li key={i}>
            <span><b translate={own ? 'no' : undefined}>{name}</b></span>
            {values.map((value, k) => (
              <div key={k}>
                <i role="img" aria-label={names[k]}><b className={k ? 'second' : ''} style={{ width: `${((value ?? 0) / max) * 100}%` }} /></i>
                <strong>{show(value)}</strong>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </figure>
  )
}

// Columns next to each other: how many students are in each part of a scale.
export function Columns({ title, rows }) {
  const most = Math.max(1, ...rows.map((row) => row.value))
  return (
    <figure className="report-chart">
      <figcaption>{title}</figcaption>
      <ol className="report-columns">
        {rows.map(({ name, value }) => (
          <li key={name}>
            <div><strong>{value}</strong><i aria-hidden="true" style={{ height: `${(value / most) * 100}%` }} /></div>
            <small>{name}</small>
          </li>
        ))}
      </ol>
    </figure>
  )
}

export function Stats({ items }) {
  return (
    <dl className="report-stats">
      {items.map(([name, value, detail]) => <div key={name}><dt>{name}</dt><dd>{value}</dd>{detail && <small>{detail}</small>}</div>)}
    </dl>
  )
}

export function Section({ icon, title, children }) {
  return <section className="report-section"><h2>{icon} {title}</h2>{children}</section>
}
