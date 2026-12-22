/** @jsxImportSource react */
// This tool stays in English, like the real one.
import { useState } from 'react'
import { fileBytes, formatSize, listFolder, mimeOf, nameOf, sizeOf, textOf } from './lib/evidence'
import { HexView } from './WiresharkSim'

// Parts that the FTK Imager and Autopsy simulators share.

// One folder of the evidence tree. current is the open folder as "<source>:<path>".
export function TreeFolder({ source, files, name, path = '', current, onOpen, icon = '📁', open: startOpen = false }) {
  const [open, setOpen] = useState(startOpen)
  const { folders } = listFolder(files, path)
  const key = `${source}:${path}`
  return (
    <li>
      <span className={current === key ? 'picked' : ''}>
        {folders.length > 0
          ? <button type="button" className="tree-toggle" aria-label={`${open ? 'Close' : 'Open'} ${name}`} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '−' : '+'}</button>
          : <i></i>}
        <button type="button" onClick={() => { setOpen(true); onOpen(key) }}>{icon} {name}</button>
      </span>
      {open && folders.length > 0 && (
        <ul>{folders.map((folder) => <TreeFolder key={folder.path} source={source} files={files} name={folder.name} path={folder.path} current={current} onOpen={onOpen} />)}</ul>
      )}
    </li>
  )
}

// items: { file, extra }. extra is shown in a last column with the title extraName.
export function FileTable({ items, picked, onPick, showPath = false, extraName, folders = [], onFolder }) {
  return (
    <div className="sim-table files" tabIndex="0" role="region" aria-label="File list">
      <table>
        <thead><tr><th>Name</th><th>Size</th><th>Modified</th><th>Status</th>{showPath && <th>Location</th>}{extraName && <th>{extraName}</th>}</tr></thead>
        <tbody>
          {folders.map((folder) => (
            <tr key={folder.path} onClick={() => onFolder(folder)}><td><button type="button">📁 {folder.name}</button></td><td></td><td></td><td>Folder</td>{showPath && <td></td>}{extraName && <td></td>}</tr>
          ))}
          {items.map(({ file, extra }) => (
            <tr key={file.p} className={`${file === picked ? 'picked' : ''} ${file.d ? 'deleted' : ''}`} onClick={() => onPick(file)}>
              <td><button type="button" aria-pressed={file === picked}>{file.d ? '❌' : '📄'} {nameOf(file.p)}</button></td>
              <td>{formatSize(sizeOf(file))}</td><td>{file.m}</td><td>{file.d ? 'Deleted' : 'Allocated'}</td>
              {showPath && <td>/{file.p.split('/').slice(0, -1).join('/')}</td>}
              {extraName && <td>{extra}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && folders.length === 0 && <p className="sim-note">There are no files here.</p>}
    </div>
  )
}

// details adds the MIME type and the hashes to the properties.
export function FileViewer({ file, details }) {
  const [tab, setTab] = useState('Text')
  if (!file) return <p className="sim-note">Choose a file to see what is inside.</p>
  const bytes = fileBytes(file)
  const text = textOf(file)
  return (
    <section className="sim-viewer" aria-label={`Contents of ${nameOf(file.p)}`}>
      <div className="sim-tabs">
        {['Text', 'Hex', 'Properties'].map((name) => <button type="button" key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
        <strong>{nameOf(file.p)}</strong>
      </div>
      {tab === 'Text' && <pre className="sim-pane sim-text" tabIndex="0">{text || (file.enc ? 'This file is encrypted. There is no readable text.' : 'There is no readable text in this file. Look at the Hex tab.')}</pre>}
      {tab === 'Hex' && <><HexView bytes={bytes} />{sizeOf(file) > bytes.length && <p className="sim-note">The first {bytes.length} of {formatSize(sizeOf(file))} bytes.</p>}</>}
      {tab === 'Properties' && (
        <dl className="sim-pane sim-props">
          {[
            ['Name', nameOf(file.p)], ['Path', `/${file.p}`], ['Size (bytes)', formatSize(sizeOf(file))], ['Status', file.d ? 'Deleted (not allocated)' : 'Allocated'],
            ['Created', file.b], ['Modified', file.m], ['Accessed', file.a], ...(details ? [['MIME type', mimeOf(file)], ['MD5', file.md5], ['SHA-1', file.sha1]] : []),
          ].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
    </section>
  )
}
