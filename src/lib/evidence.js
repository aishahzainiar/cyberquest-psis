// Files of a pretend disk, for the FTK Imager and Autopsy simulators.
// A file: { p: path, c: text, sig: real type, z: size, b/m/a: created, modified, accessed, d: deleted, enc: encrypted, md5, sha1 }

const SIGNATURES = {
  jpg: ['\xff\xd8\xff\xe0\x00\x10JFIF\x00', 'image/jpeg'], png: ['\x89PNG\r\n\x1a\n', 'image/png'], gif: ['GIF89a', 'image/gif'],
  pdf: ['%PDF-1.7\n', 'application/pdf'], zip: ['PK\x03\x04', 'application/zip'], rar: ['Rar!\x1a\x07\x01', 'application/x-rar-compressed'],
  docx: ['PK\x03\x04\x14\x00word/document.xml', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xlsx: ['PK\x03\x04\x14\x00xl/workbook.xml', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  exe: ['MZ\x90\x00\x03\x00This program cannot be run in DOS mode.', 'application/x-msdownload'], sqlite: ['SQLite format 3\x00', 'application/x-sqlite3'],
  mp4: ['\x00\x00\x00\x18ftypmp42', 'video/mp4'], mp3: ['ID3\x03\x00', 'audio/mpeg'], lnk: ['L\x00\x00\x00\x01\x14\x02\x00', 'application/x-ms-shortcut'],
}
const EXTENSIONS = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', pdf: 'application/pdf', zip: 'application/zip', rar: 'application/x-rar-compressed',
  docx: SIGNATURES.docx[1], xlsx: SIGNATURES.xlsx[1], exe: 'application/x-msdownload', mp4: 'video/mp4', mp3: 'audio/mpeg', lnk: 'application/x-ms-shortcut',
  txt: 'text/plain', csv: 'text/plain', log: 'text/plain', eml: 'text/plain', ini: 'text/plain', bat: 'text/plain', ps1: 'text/plain', html: 'text/plain',
}

export const GROUPS = {
  Images: /^image\//, Videos: /^video\//, Audio: /^audio\//, Archives: /zip$|rar/, Databases: /sqlite/,
  Documents: /pdf|openxml|text\/plain/, Executables: /msdownload/,
}

export const nameOf = (path) => path.split('/').pop()
export const extensionOf = (path) => (nameOf(path).includes('.') ? nameOf(path).split('.').pop().toLowerCase() : '')

export function fileBytes(file) {
  const start = [...(SIGNATURES[file.sig]?.[0] ?? '')].map((char) => char.charCodeAt(0))
  const text = [...new TextEncoder().encode(file.c ?? '')]
  const bytes = [...start, ...text]
  // A big file shows its first part only, filled up with data that says nothing.
  const wanted = Math.min(file.z ?? bytes.length, 480)
  for (let i = bytes.length; i < wanted; i++) bytes.push((i * 197 + (file.z ?? 0) * 61 + ((i * i) % 251)) % 256)
  return bytes
}

export const sizeOf = (file) => file.z ?? fileBytes(file).length
export const mimeOf = (file) => (file.enc ? 'application/octet-stream' : SIGNATURES[file.sig]?.[1] ?? 'text/plain')

// True when the name of a file says something else than its first bytes.
export function isMismatch(file) {
  const expected = EXTENSIONS[extensionOf(file.p)]
  return Boolean(expected) && !file.enc && expected !== mimeOf(file)
}

const printable = (byte) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '.')
export function hexRows(bytes) {
  const rows = []
  for (let i = 0; i < bytes.length; i += 16) {
    const part = bytes.slice(i, i + 16)
    rows.push({
      offset: i.toString(16).padStart(8, '0'),
      hex: part.map((byte) => byte.toString(16).padStart(2, '0')).join(' '),
      text: part.map(printable).join(''),
    })
  }
  return rows
}

// The readable text of a file, as "strings" shows it.
export function textOf(file) {
  if (file.enc) return ''
  return file.c ?? ''
}

// The folders and files directly inside a folder. The top folder is ''.
export function listFolder(files, folder) {
  const start = folder ? `${folder}/` : ''
  const folders = new Map()
  const inside = []
  for (const file of files) {
    if (!file.p.startsWith(start)) continue
    const [first, ...rest] = file.p.slice(start.length).split('/')
    if (rest.length) folders.set(first, start + first)
    else inside.push(file)
  }
  return { folders: [...folders].map(([name, path]) => ({ name, path })).sort((a, b) => a.name.localeCompare(b.name)), files: inside }
}

export const formatSize = (size) => size.toLocaleString('en-GB')

// Searches names and contents. kind: 'part', 'word' or 'pattern'. Throws an error for a pattern that is not valid.
export function searchFiles(files, words, kind) {
  const safe = words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(kind === 'pattern' ? words : kind === 'word' ? `\\b${safe}\\b` : safe, 'i')
  return files.flatMap((file) => {
    const text = textOf(file)
    const match = pattern.exec(text)
    if (match) {
      const from = Math.max(0, match.index - 30)
      return [{ file, preview: `${from ? '…' : ''}${text.slice(from, match.index + match[0].length + 40).replace(/\s+/g, ' ')}…` }]
    }
    return pattern.test(nameOf(file.p)) ? [{ file, preview: 'Found in the file name' }] : []
  })
}
