/** @jsxImportSource react */
// This tool stays in English, like the real one.
import { useState } from 'react'
import { formatSize, listFolder, nameOf, textOf } from './lib/evidence'
import { useWork } from './lib/useWork'
import { FileTable, FileViewer, TreeFolder } from './EvidenceParts'
import { Rows } from './WiresharkSim'

const TYPES = { dd: 'Raw (dd)', SMART: 'SMART', E01: 'E01 (EnCase)', AFF: 'AFF' }
const EMPTY_IMAGE = { source: '', type: 'dd', case: '', evidence: '', examiner: '', name: '', fragment: '1500', compression: '0', verify: false }

// world: { drives: [{ id, model, serial, size, md5, sha1, parts: [{ name, fs, files, free }] }], images: [{ name, size, md5, now }], start, blocker, ram }
export default function FtkSim({ world, onState }) {
  const report = useWork(onState)
  const [added, setAdded] = useState(world.start ?? [])
  const [blocker, setBlocker] = useState(false)
  const [panel, setPanel] = useState(null)
  const [folder, setFolder] = useState('')
  const [picked, setPicked] = useState(null)
  const [message, setMessage] = useState('')
  const [made, setMade] = useState([]) // images that the student created

  const [source, path = ''] = folder.split(':')
  const [driveId, partIndex] = source.split('#')
  const drive = world.drives.find((item) => item.id === driveId)
  const part = drive?.parts[partIndex]
  const inside = part ? listFolder(part.files, path) : { folders: [], files: [] }

  function toggle(name) {
    setMessage('')
    setPanel(panel === name ? null : name)
  }

  function open(key) {
    setFolder(key)
    setPicked(null)
  }

  function add(id) {
    if (!added.includes(id)) setAdded([...added, id])
    report({ [`added:${id}`]: 'yes', ...(blocker && { [`added-safely:${id}`]: 'yes' }) })
    setPanel(null)
    setMessage(`${id} was added to the evidence tree.`)
  }

  function exportFile() {
    report({ [`exported:${picked.p}`]: 'yes' })
    setMessage(`${nameOf(picked.p)} was exported to C:\\Export.`)
  }

  function created(form, item) {
    setMade([...made, { name: form.name, size: item.size, md5: item.md5, now: item.md5 }])
    report(Object.fromEntries(Object.entries({ ...form, verify: form.verify ? 'yes' : 'no', blocker: blocker ? 'on' : 'off' }).map(([key, value]) => [`image.${key}`, value.trim?.() ?? value])))
  }

  return (
    <div className="sim sim-ftk">
      <div className="sim-tools" role="toolbar" aria-label="Tools">
        {[['add', 'Add Evidence Item'], ['image', 'Create Disk Image'], ['verify', 'Verify Image'], ...(world.ram ? [['ram', 'Capture Memory']] : [])].map(([id, name]) => (
          <button type="button" key={id} aria-pressed={panel === id} onClick={() => toggle(id)}>{name}</button>
        ))}
        <button type="button" aria-pressed={panel === 'hashes'} disabled={!part} onClick={() => { toggle('hashes'); report({ hashes: 'yes' }) }}>Export File Hash List</button>
        <button type="button" disabled={!picked} onClick={exportFile}>Export File</button>
        {world.blocker && (
          <button type="button" role="switch" aria-checked={blocker} onClick={() => { setBlocker(!blocker); report({ blocker: blocker ? 'off' : 'on' }) }}>🛡️ Write blocker: {blocker ? 'ON' : 'OFF'}</button>
        )}
      </div>
      {message && <p className="sim-note good" role="status">{message}</p>}

      {panel === 'add' && (
        <section className="sim-panel">
          <h3>Select a source</h3>
          <ul className="sim-choices">
            {world.drives.map((item) => (
              <li key={item.id}><button type="button" disabled={added.includes(item.id)} onClick={() => add(item.id)}><strong>{item.id}</strong> {item.model} · {formatSize(item.size)} bytes · Serial {item.serial}{added.includes(item.id) && ' (added)'}</button></li>
            ))}
          </ul>
        </section>
      )}
      {panel === 'image' && <ImageForm world={world} blocker={blocker} onCreated={created} onClose={() => setPanel(null)} />}
      {panel === 'verify' && <VerifyPanel images={[...(world.images ?? []), ...made]} onVerified={(name) => report({ [`verified:${name}`]: 'yes' })} />}
      {panel === 'ram' && <RamForm ram={world.ram} onSaved={(name, pagefile) => report({ 'ram.name': name, 'ram.pagefile': pagefile ? 'yes' : 'no' })} />}
      {panel === 'hashes' && part && (
        <section className="sim-panel">
          <h3>File hash list: {part.name}</h3>
          <Rows head={['MD5', 'SHA-1', 'File']} rows={part.files.map((file) => [file.md5, file.sha1, `${file.p}${file.d ? ' (deleted)' : ''}`])} />
        </section>
      )}

      <div className="sim-explorer">
        <nav className="sim-tree" aria-label="Evidence tree">
          <h3>Evidence Tree</h3>
          {added.length === 0 && <p className="sim-note">Empty. Add an evidence item first.</p>}
          <ul>
            {world.drives.filter((item) => added.includes(item.id)).map((item) => (
              <li key={item.id}>
                <span className={folder === item.id ? 'picked' : ''}><i></i><button type="button" onClick={() => open(item.id)}>💽 {item.id}</button></span>
                <ul>
                  {item.parts.map((one, i) => <TreeFolder key={one.name} source={`${item.id}#${i}`} files={one.files} name={`${one.name} [${one.fs}]`} icon="🗂️" current={folder} onOpen={open} open />)}
                  {item.parts.map((one, i) => one.free && (
                    <li key={`free-${one.name}`}><span className={folder === `${item.id}#${i}:*free` ? 'picked' : ''}><i></i><button type="button" onClick={() => open(`${item.id}#${i}:*free`)}>▫️ [unallocated space]</button></span></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sim-main">
          {drive && !part && (
            <dl className="sim-pane sim-props">
              {[['Drive', drive.id], ['Drive Model', drive.model], ['Drive Serial Number', drive.serial], ['Interface', drive.link ?? 'SATA'], ['Bytes per Sector', '512'], ['Sector Count', formatSize(drive.size / 512)], ['Size (bytes)', formatSize(drive.size)], ['Partitions', String(drive.parts.length)]].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
          {part && path === '*free' && <pre className="sim-pane sim-text" tabIndex="0">{part.free}</pre>}
          {part && path !== '*free' && (
            <>
              <FileTable items={inside.files.map((file) => ({ file }))} folders={inside.folders} onFolder={(item) => open(`${source}:${item.path}`)} picked={picked} onPick={setPicked} />
              <FileViewer key={picked?.p} file={picked} />
              {picked && textOf(picked) && <p className="sim-status">A preview never changes the evidence.</p>}
            </>
          )}
          {!drive && <p className="sim-note">Choose something in the evidence tree.</p>}
        </div>
      </div>
    </div>
  )
}

function ImageForm({ world, blocker, onCreated, onClose }) {
  const [form, setForm] = useState(EMPTY_IMAGE)
  const [done, setDone] = useState(null)
  const sources = world.drives.flatMap((drive) => [
    { id: drive.id, name: `Physical Drive: ${drive.id} (${drive.model})`, size: drive.size, md5: drive.md5, sha1: drive.sha1 },
    ...drive.parts.map((part) => ({ id: `${drive.id} ${part.name}`, name: `Logical Drive: ${drive.id}, ${part.name}`, size: part.size ?? drive.size, md5: part.md5 ?? drive.md5, sha1: part.sha1 ?? drive.sha1 })),
  ])
  const set = (event) => setForm({ ...form, [event.target.name]: event.target.type === 'checkbox' ? event.target.checked : event.target.value })

  function submit(event) {
    event.preventDefault()
    const item = sources.find((one) => one.id === form.source)
    onCreated(form, item)
    setDone({ ...form, item, blocker })
  }

  if (done) {
    const { item } = done
    return (
      <section className="sim-panel" role="status">
        <div className="sim-panel-top"><h3>Image created successfully</h3><button type="button" onClick={onClose}>Close</button></div>
        <pre className="sim-pane sim-text">{[
          `Case Number: ${done.case || '-'}`, `Evidence Number: ${done.evidence || '-'}`, `Examiner: ${done.examiner || '-'}`, '',
          `Source: ${item.name}`, `Image: ${done.name}.${{ dd: '001', SMART: 's01', E01: 'E01', AFF: 'aff' }[done.type]} (${TYPES[done.type]})`, `Bytes: ${formatSize(item.size)}`, '',
          `Computed MD5:  ${item.md5}`, `Computed SHA1: ${item.sha1}`,
          ...(done.verify ? ['', 'Image Verification Results:', ` MD5:  ${item.md5} : verified`, ` SHA1: ${item.sha1} : verified`] : ['', 'The image was not verified.']),
          ...(world.blocker && !done.blocker ? ['', 'WARNING: The write blocker was off. The evidence may have been changed!'] : []),
        ].join('\n')}</pre>
      </section>
    )
  }

  return (
    <form className="sim-panel sim-form" onSubmit={submit}>
      <h3>Create Disk Image</h3>
      <label>Source<select name="source" required value={form.source} onChange={set}><option value="">Choose a source</option>{sources.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Image type<select name="type" value={form.type} onChange={set}>{Object.entries(TYPES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Case number<input name="case" value={form.case} onChange={set} /></label>
      <label>Evidence number<input name="evidence" value={form.evidence} onChange={set} /></label>
      <label>Examiner<input name="examiner" value={form.examiner} onChange={set} /></label>
      <label>Image file name (no extension)<input name="name" required value={form.name} onChange={set} /></label>
      <label>Fragment size (MB, 0 = do not split)<input name="fragment" type="number" min="0" required value={form.fragment} onChange={set} /></label>
      <label>Compression (0 = none, 9 = smallest)<input name="compression" type="number" min="0" max="9" required value={form.compression} onChange={set} /></label>
      <label className="sim-check"><input name="verify" type="checkbox" checked={form.verify} onChange={set} /> Verify images after they are created</label>
      <button className="sim-go">Start</button>
    </form>
  )
}

function VerifyPanel({ images, onVerified }) {
  const [name, setName] = useState('')
  const image = images.find((item) => item.name === name)
  return (
    <section className="sim-panel">
      <h3>Verify Drive/Image</h3>
      {images.length === 0 && <p>There are no image files yet. Create one first.</p>}
      <ul className="sim-choices">
        {images.map((item) => <li key={item.name}><button type="button" aria-pressed={item === image} onClick={() => { setName(item.name); onVerified(item.name) }}><strong>{item.name}</strong> {formatSize(item.size)} bytes</button></li>)}
      </ul>
      {image && (
        <dl className="sim-pane sim-props" role="status">
          {[['Name', image.name], ['MD5 now', image.now], ['MD5 stored in the image', image.md5], ['Result', image.now === image.md5 ? '✅ Match' : '❌ Mismatch']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
    </section>
  )
}

function RamForm({ ram, onSaved }) {
  const [name, setName] = useState('')
  const [pagefile, setPagefile] = useState(false)
  const [saved, setSaved] = useState(false)
  return (
    <form className="sim-panel sim-form" onSubmit={(event) => { event.preventDefault(); setSaved(true); onSaved(name.trim(), pagefile) }}>
      <h3>Memory Capture</h3>
      <label>Destination file name<input required placeholder="memdump.mem" value={name} onChange={(event) => { setName(event.target.value); setSaved(false) }} /></label>
      <label className="sim-check"><input type="checkbox" checked={pagefile} onChange={(event) => { setPagefile(event.target.checked); setSaved(false) }} /> Include pagefile</label>
      <button className="sim-go">Capture Memory</button>
      {saved && <pre className="sim-pane sim-text" role="status">{`Memory capture finished successfully: ${name}\nSize: ${formatSize(ram.size)} bytes\n\nReadable text in the memory:\n${ram.text}`}</pre>}
    </form>
  )
}
