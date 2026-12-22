/** @jsxImportSource react */
// This tool stays in English, like the real one.
import { useMemo, useState } from 'react'
import { extensionOf, GROUPS, isMismatch, listFolder, mimeOf, nameOf, searchFiles } from './lib/evidence'
import { useWork } from './lib/useWork'
import { FileTable, FileViewer, TreeFolder } from './EvidenceParts'
import { Rows } from './WiresharkSim'

const MODULES = ['Recent Activity', 'Hash Lookup', 'File Type Identification', 'Extension Mismatch Detector', 'Keyword Search', 'Email Parser', 'Picture Analyzer', 'Encryption Detection']
// The module that finds each kind of artifact. All others come from Recent Activity.
const FOUND_BY = { 'E-Mail Messages': 'Email Parser', 'EXIF Metadata': 'Picture Analyzer' }
const TAGS = ['Bookmark', 'Follow Up', 'Notable Item']

// world: { source, files, artifacts: { name: { head, rows } }, hashsets: { name: [md5] }, setup }
export default function AutopsySim({ world, onState }) {
  const report = useWork(onState)
  const [ready, setReady] = useState(!world.setup)
  const [modules, setModules] = useState(MODULES)

  function start(form) {
    setModules(form.modules)
    setReady(true)
    report({ 'case.name': form.name, 'case.number': form.number, 'case.examiner': form.examiner, ...Object.fromEntries(form.modules.map((name) => [`module:${name}`, 'on'])) })
  }

  return ready
    ? <Case world={world} modules={modules} report={report} onModules={(list) => { setModules(list); report(Object.fromEntries(MODULES.map((name) => [`module:${name}`, list.includes(name) ? 'on' : 'off']))) }} />
    : <NewCase source={world.source} onStart={start} />
}

function ModuleBoxes({ chosen, onChange }) {
  return (
    <fieldset className="sim-modules">
      <legend>Ingest modules</legend>
      {MODULES.map((name) => (
        <label key={name} className="sim-check"><input type="checkbox" checked={chosen.includes(name)} onChange={() => onChange(chosen.includes(name) ? chosen.filter((other) => other !== name) : [...chosen, name])} /> {name}</label>
      ))}
    </fieldset>
  )
}

function NewCase({ source, onStart }) {
  const [form, setForm] = useState({ name: '', number: '', examiner: '', modules: [] })
  const set = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  return (
    <form className="sim sim-panel sim-form" onSubmit={(event) => { event.preventDefault(); onStart({ ...form, name: form.name.trim(), number: form.number.trim(), examiner: form.examiner.trim() }) }}>
      <h3>New Case</h3>
      <label>Case name<input name="name" required value={form.name} onChange={set} /></label>
      <label>Case number<input name="number" value={form.number} onChange={set} /></label>
      <label>Examiner<input name="examiner" value={form.examiner} onChange={set} /></label>
      <label>Data source<select disabled value={source}><option>{source}</option></select></label>
      <ModuleBoxes chosen={form.modules} onChange={(modules) => setForm({ ...form, modules })} />
      <button className="sim-go">Create Case and Add Data Source</button>
    </form>
  )
}

function Case({ world, modules, report, onModules }) {
  const { files, artifacts = {}, hashsets = {} } = world
  const [view, setView] = useState('folder:disk:')
  const [picked, setPicked] = useState(null)
  const [tags, setTags] = useState({})
  const [panel, setPanel] = useState(null)
  const [found, setFound] = useState(null) // { words, items } of the last keyword search

  const has = (name) => modules.includes(name)
  const views = useMemo(() => {
    const list = { deleted: ['Deleted Files', files.filter((file) => file.d)] }
    for (const [name, pattern] of Object.entries(GROUPS)) {
      list[`ext:${name}`] = [name, files.filter((file) => (has('File Type Identification') ? pattern.test(mimeOf(file)) : pattern.test(byName(file))))]
    }
    if (has('Extension Mismatch Detector')) list.mismatch = ['Extension Mismatch Detected', files.filter(isMismatch)]
    if (has('Encryption Detection')) list.encrypted = ['Encryption Detected', files.filter((file) => file.enc)]
    if (has('Hash Lookup')) for (const [name, hashes] of Object.entries(hashsets)) list[`hash:${name}`] = [`Hashset Hits: ${name}`, files.filter((file) => hashes.includes(file.md5))]
    return list
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, hashsets, modules])
  const shownArtifacts = Object.entries(artifacts).filter(([name]) => has(FOUND_BY[name] ?? 'Recent Activity'))

  function open(next) {
    setView(next)
    setPicked(null)
    setPanel(null)
  }

  function tag(name) {
    const next = { ...tags }
    if (name) next[picked.p] = name
    else delete next[picked.p]
    setTags(next)
    report({ [`tag:${picked.p}`]: name || null })
  }

  const node = (id, name, count) => (
    <li key={id}><span className={view === id ? 'picked' : ''}><i></i><button type="button" onClick={() => open(id)}>{name} ({count})</button></span></li>
  )

  let content
  if (view.startsWith('folder:')) {
    const path = view.slice('folder:disk:'.length)
    const inside = listFolder(files, path)
    content = <FileTable items={inside.files.map((file) => ({ file }))} folders={inside.folders} onFolder={(folder) => open(`folder:disk:${folder.path}`)} picked={picked} onPick={setPicked} />
  } else if (view.startsWith('artifact:')) {
    const { head, rows } = artifacts[view.slice(9)]
    content = <Rows head={head} rows={rows} />
  } else if (view === 'search') {
    content = <FileTable items={found.items.map(({ file, preview }) => ({ file, extra: preview }))} extraName="Preview" picked={picked} onPick={setPicked} showPath />
  } else if (view === 'tags') {
    content = <FileTable items={files.filter((file) => tags[file.p]).map((file) => ({ file, extra: tags[file.p] }))} extraName="Tag" picked={picked} onPick={setPicked} showPath />
  } else {
    content = <FileTable items={(views[view]?.[1] ?? []).map((file) => ({ file, extra: view === 'mismatch' ? mimeOf(file) : undefined }))} extraName={view === 'mismatch' ? 'Real type' : undefined} picked={picked} onPick={setPicked} showPath />
  }
  const isFiles = !view.startsWith('artifact:')

  return (
    <div className="sim sim-autopsy">
      <div className="sim-tools" role="toolbar" aria-label="Tools">
        {has('Keyword Search') && <button type="button" aria-pressed={panel === 'search'} onClick={() => setPanel(panel === 'search' ? null : 'search')}>Keyword Search</button>}
        <button type="button" aria-pressed={panel === 'timeline'} onClick={() => setPanel(panel === 'timeline' ? null : 'timeline')}>Timeline</button>
        <button type="button" aria-pressed={panel === 'modules'} onClick={() => setPanel(panel === 'modules' ? null : 'modules')}>Run Ingest Modules</button>
        <button type="button" aria-pressed={panel === 'report'} onClick={() => setPanel(panel === 'report' ? null : 'report')}>Generate Report</button>
      </div>

      {panel === 'search' && <SearchForm files={files} onFound={(words, items) => { setFound({ words, items }); open('search'); report({ search: words.toLowerCase() }) }} />}
      {panel === 'timeline' && <Timeline files={files} artifacts={Object.fromEntries(shownArtifacts)} />}
      {panel === 'modules' && <section className="sim-panel"><ModuleBoxes chosen={modules} onChange={onModules} /></section>}
      {panel === 'report' && <ReportForm source={world.source} files={files} tags={tags} artifacts={shownArtifacts} onMade={(format) => report({ report: format, 'report.tagged': String(Object.keys(tags).length) })} />}

      <div className="sim-explorer">
        <nav className="sim-tree" aria-label="Case tree">
          <h3>Data Sources</h3>
          <ul><TreeFolder source="folder:disk" files={files} name={world.source} icon="💽" current={view} onOpen={open} open /></ul>
          <h3>File Views</h3>
          <ul>{Object.entries(views).filter(([id]) => id === 'deleted' || id.startsWith('ext:')).map(([id, [name, list]]) => node(id, name, list.length))}</ul>
          {shownArtifacts.length > 0 && <><h3>Data Artifacts</h3><ul>{shownArtifacts.map(([name, { rows }]) => node(`artifact:${name}`, name, rows.length))}</ul></>}
          <h3>Analysis Results</h3>
          <ul>
            {Object.entries(views).filter(([id]) => /^(mismatch|encrypted|hash:)/.test(id)).map(([id, [name, list]]) => node(id, name, list.length))}
            {found && node('search', `Keyword Hits: ${found.words}`, found.items.length)}
          </ul>
          <h3>Tags</h3>
          <ul>{node('tags', 'Tagged files', Object.keys(tags).length)}</ul>
        </nav>
        <div className="sim-main">
          {content}
          {isFiles && picked && (
            <p className="sim-tagger"><label htmlFor="sim-tag">Tag this file</label>
              <select id="sim-tag" value={tags[picked.p] ?? ''} onChange={(event) => tag(event.target.value)}><option value="">No tag</option>{TAGS.map((name) => <option key={name}>{name}</option>)}</select>
            </p>
          )}
          {isFiles && <FileViewer key={picked?.p} file={picked} details />}
        </div>
      </div>
    </div>
  )
}

const NAMES = { jpg: 'image/', png: 'image/', gif: 'image/', mp4: 'video/', mp3: 'audio/', zip: 'zip', rar: 'rar', db: 'sqlite', sqlite: 'sqlite', pdf: 'pdf', docx: 'openxml', xlsx: 'openxml', txt: 'text/plain', csv: 'text/plain', log: 'text/plain', exe: 'msdownload' }
const byName = (file) => NAMES[extensionOf(file.p)] ?? ''

function SearchForm({ files, onFound }) {
  const [words, setWords] = useState('')
  const [kind, setKind] = useState('part')
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    try {
      onFound(words.trim(), searchFiles(files, words.trim(), kind))
    } catch {
      setError('This regular expression is not valid.')
    }
  }
  return (
    <form className="sim-panel sim-form" onSubmit={submit}>
      <label>Search for<input required value={words} onChange={(event) => { setWords(event.target.value); setError('') }} /></label>
      <label>Kind<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="part">Substring match</option><option value="word">Exact match</option><option value="pattern">Regular expression</option></select></label>
      <button className="sim-go" disabled={!words.trim()}>Search</button>
      {error && <p className="sim-note bad" role="alert">{error}</p>}
    </form>
  )
}

const DATE = /^\d{4}-\d\d-\d\d \d\d:\d\d/

function Timeline({ files, artifacts }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const events = useMemo(() => [
    ...files.flatMap((file) => [['b', 'File Created'], ['m', 'File Modified'], ['a', 'File Accessed']].map(([key, name]) => [file[key], name, file.p])),
    ...Object.entries(artifacts).flatMap(([name, { rows }]) => rows.flatMap((row) => {
      const time = row.find((cell) => DATE.test(cell))
      return time ? [[time, name, row.filter((cell) => cell !== time).join(' · ')]] : []
    })),
  ].sort((a, b) => a[0].localeCompare(b[0])), [files, artifacts])
  const shown = events.filter(([time]) => (!from || time.slice(0, 10) >= from) && (!to || time.slice(0, 10) <= to))
  return (
    <section className="sim-panel sim-form">
      <h3>Timeline: {shown.length} of {events.length} events</h3>
      <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      <Rows head={['Time', 'Event', 'Description']} rows={shown} />
    </section>
  )
}

function ReportForm({ source, files, tags, artifacts, onMade }) {
  const [format, setFormat] = useState('HTML')
  const [made, setMade] = useState('')
  const tagged = files.filter((file) => tags[file.p])
  return (
    <form className="sim-panel sim-form" onSubmit={(event) => { event.preventDefault(); setMade(format); onMade(format) }}>
      <h3>Generate Report</h3>
      <label>Format<select value={format} onChange={(event) => { setFormat(event.target.value); setMade('') }}><option>HTML</option><option>Excel</option><option>Text</option></select></label>
      <button className="sim-go">Generate</button>
      {made && (
        <pre className="sim-pane sim-text" role="status">{[
          `Autopsy Forensic Report (${made})`, `Data source: ${source}`, `Files: ${files.length}`, ...artifacts.map(([name, { rows }]) => `${name}: ${rows.length}`), '',
          `Tagged files: ${tagged.length}`, ...tagged.map((file) => ` [${tags[file.p]}] ${nameOf(file.p)}  MD5 ${file.md5}`),
        ].join('\n')}</pre>
      )}
    </form>
  )
}
