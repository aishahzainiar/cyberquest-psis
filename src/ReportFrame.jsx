import { dateLocale, t } from './lang'
import { downloadCsv } from './lib/survey'

// A name for a file: letters and numbers only.
const fileName = (parts) => ['cyberquest', ...parts].join('-').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/-$/, '')

// The browser makes the PDF: "Save as PDF" is in its print window. The title of the page becomes the name of the file.
function savePdf(name) {
  const title = document.title
  document.title = name
  window.addEventListener('afterprint', () => { document.title = title }, { once: true })
  window.print()
}

// The top of every report, with its two files. file: the parts of the file name. rows: the table for Excel.
export default function ReportFrame({ title, lines, at, file, rows, children }) {
  const name = fileName([...file, at.toLocaleDateString('en-CA')])
  return (
    <>
      <div className="report-files">
        <button type="button" className="class-btn primary" onClick={() => savePdf(name)}>⬇ Download PDF</button>
        <button type="button" className="class-btn" onClick={() => downloadCsv(`${name}.csv`, rows())}>⬇ Download Excel (CSV)</button>
        <small>For a PDF, choose "Save as PDF" in the window that opens.</small>
      </div>
      <article className="report-page">
        <header className="report-head">
          <span className="admin-eyebrow" translate="no">CYBERQUEST</span>
          <h1>{title}</h1>
          {lines.filter(([, value]) => value).map(([label, value, own]) => <p key={label}><span>{t(label)}: </span><strong translate={own ? 'no' : undefined}>{value}</strong></p>)}
          <p><span>Report date: </span><strong>{at.toLocaleString(dateLocale('en-GB'), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong></p>
        </header>
        {children}
      </article>
    </>
  )
}
