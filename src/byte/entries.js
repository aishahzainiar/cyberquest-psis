import { splitNote } from '../lib/noteBlocks'

// Turns the notes and the activities into entries for brain.js. malay(text) gives the Malay of a text, or nothing.
const noNumber = (title) => title.replace(/^[\d.]+\s+/, '')
const inMalay = (malay, title, body) => ({ title: malay(title) ?? '', body: malay(body) ?? '' })

// Other names for a note, which its title does not have.
const ALSO = {
  'Information Classification': 'data classification classify label level sulit secret',
  'Risk Identification': 'risk management pengurusan',
  'Goals of Information Security': 'cia triad three goal',
  'Username and Password Management': 'password strong kuat create',
  'Laws and Regulations': 'cyber law siber computer komputer privacy privasi intellectual property international',
  'Key Terms: Risk, Threat, Vulnerability and Attack': 'cybersecurity',
}

export function noteEntries(notes, malay) {
  return notes.flatMap((note) => {
    const noteId = `${note.subtopic}-${note.note_order ?? ''}-${note.title}`
    const blocks = splitNote(note.content)
    const texts = blocks.filter(({ text }) => text).map(({ text }) => text)
    const cards = blocks.filter(({ title }) => title)
    const base = { noteId, subtopic: note.subtopic }
    const whole = {
      ...base, id: noteId, kind: 'note', title: noNumber(note.title), body: texts[0] ?? '', rest: texts.slice(1), more: ALSO[noNumber(note.title)],
      cards: cards.map((_, i) => `${noteId}-${i}`),
      malay: { title: noNumber(malay(note.title) ?? ''), body: malay(texts[0] ?? '') ?? '' },
    }
    return [whole, ...cards.map(({ title, body }, i) => ({
      ...base, id: `${noteId}-${i}`, kind: 'card', title, body, parent: note.title, malay: inMalay(malay, title, body),
    }))]
  })
}

export const activityEntries = (items, malay) => items.map(({ kind, title, tagline, subtopic, path, picture }) => ({
  id: `${kind}-${path}`, kind, title, body: tagline, subtopic, path, picture, malay: inMalay(malay, title, tagline ?? ''),
}))

// Everything that must be translated, for one request to the database.
export const textsOf = (notes) => notes.flatMap((note) => [note.title, ...splitNote(note.content).flatMap(({ title, body, text }) => [title, body, text])]).filter(Boolean)
