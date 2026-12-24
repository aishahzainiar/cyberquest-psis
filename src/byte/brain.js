import { isClose, joinSame, wordsOf } from './words'

// BYTE is not a paid AI service. It looks for the best answer in the notes, the activities and the guide of
// this website, on the device of the user. Questions are not sent anywhere.
//
// An entry: { id, kind, title, body, more, malay, path, subtopic, cards, parent }
//   kind   note (a whole note), card (a part of a note), guide (about the website), or an activity such as Cyber Lab
//   more   other words for it. malay: its Malay title and text, only to find it
const WEIGHT = { note: 1, card: 1.05, guide: 1.1, subtopic: 1 }
const ACTIVITY = 0.62
const isLesson = ({ kind }) => kind in WEIGHT && kind !== 'guide'
export const isActivity = ({ kind }) => !(kind in WEIGHT)

export function makeIndex(entries) {
  const seen = new Map()
  const rows = entries.map((entry) => {
    const title = new Set([entry.title, entry.malay?.title ?? ''].flatMap(wordsOf))
    // The first words of a definition: "Phishing is a cyberattack where...". A list has none.
    const first = new Set([entry.body ?? '', entry.malay?.body ?? ''].filter((text) => !/^[•\d]/.test(text)).flatMap((text) => wordsOf(text.split(/\s+/).slice(0, 7).join(' '))))
    const words = new Map()
    const add = (text, points) => wordsOf(text ?? '').forEach((word) => words.set(word, Math.max(points, words.get(word) ?? 0)))
    add(entry.body, 1)
    add(entry.malay?.body, 1)
    add(entry.parent, 1.8)
    add(entry.more, 3.4)
    title.forEach((word) => words.set(word, 4))
    words.forEach((_, word) => seen.set(word, (seen.get(word) ?? 0) + 1))
    return { entry, words, first, size: Math.max(1, wordsOf(entry.title).length) }
  })
  return { rows, seen, entries }
}

const rare = (index, word) => Math.log(1 + index.rows.length / (1 + (index.seen.get(word) ?? 0)))

function match(row, word) {
  const same = row.words.get(word)
  if (same) return [same, 1]
  let best = [0, 0]
  for (const [other, points] of row.words) {
    if (points < 3) continue // a wrong letter is only forgiven in a title
    const alike = isClose(word, other) ? 0.75 : other.length > 4 && word.length > 4 && (other.startsWith(word) || word.startsWith(other)) ? 0.8 : 0
    if (points * alike > best[0]) best = [points * alike, alike]
  }
  return best
}

// The entries for these words, best first. cover: how much of the question an entry knows about.
export function search(index, words, wanted = () => true) {
  const asked = [...new Set(words)]
  const all = asked.reduce((sum, word) => sum + rare(index, word), 0)
  if (!all) return []
  return index.rows.filter(({ entry }) => wanted(entry)).map((row) => {
    let points = 0
    let known = 0
    let titles = 0
    let starts = true
    for (const word of asked) {
      const [value, alike] = match(row, word)
      points += rare(index, word) * value
      known += rare(index, word) * alike
      if (value >= 3) titles += 1
      if (!row.first.has(word)) starts = false
    }
    const shape = 0.55 + 0.45 * Math.min(1, titles / row.size)
    const exact = titles === asked.length && titles >= row.size ? 1.5 : 1
    const short = isLesson(row.entry) && (row.entry.body ?? '').length < 40 ? 0.8 : 1 // another note explains it better
    const weight = isActivity(row.entry) ? ACTIVITY : WEIGHT[row.entry.kind]
    return { entry: row.entry, cover: known / all, score: (points / all) * shape * exact * short * weight * (starts && row.entry.kind !== 'guide' ? 1.45 : 1) }
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score)
}

const good = ({ cover, score }) => cover >= 0.6 && score >= 0.55

const GREETING = /^ (?:hai|hi+|hello|hey|helo|salam|assalamualaikum|selamat (?:pagi|petang|malam|tengah hari|sejahtera)|good (?:morning|afternoon|evening))(?: byte| there| semua)? $/
const THANKS = /^ (?:ok(?:ay)? )?(?:terima kasih|tq|thank(?:s| you)|thx|tenkiu|baik|bagus|nice|great|cool|ok|okay|okey)(?: .{0,18})? $/
const WHO = / (?:who are you|what are you|what can you do|siapa (?:awak|kamu|anda|byte|kau)|awak siapa|apa (?:awak|byte|anda|kamu) boleh|who is byte|are you (?:an? )?(?:ai|robot|human|real)|awak (?:ai|robot)|boleh tanya apa) /
const CHEAT = / (?:answers?|jawapan|skema|bocor(?:an|kan)?|cheat|tiru|leak(?:ed)?) /
const TASK = / (?:quiz|test|pretest|posttest|lab|simulator|game|survey|soalan|questions?|mission|case study|kajian kes|homework) /
const KINDS = [[/ lab /, 'Cyber Lab'], [/ simulator /, 'Tool Simulator'], [/ simulation /, '3D Simulation'], [/ game /, 'Cyber Game']]
const PRACTISE = / (?:lab|game|simulation|simulator|practise|practice|latihan|activit(?:y|ies)|aktiviti|main|play) /
const PRACTISE_WORDS = new Set(['lab', 'game', 'simulation', 'simulator', 'practise', 'practice', 'latihan', 'activity', 'aktiviti', 'main', 'play', 'cyber', 'siber'])
const NOT_TOPIC = new Set(['example', 'difference'])

// The lines of a note that give an example.
function exampleIn(entry, index) {
  const lines = (entry.body ?? '').split('\n').filter((line) => /^•?\s*(?:real |more )?examples?\b/i.test(line))
  if (lines.length) return entry
  return index.entries.find((other) => other.kind === 'card' && other.noteId === entry.noteId && /^(?:real |more )?examples?$/i.test(other.title))
}

// What BYTE answers: { type, found, others, activities, chapter, subtopic }. ByteChat.jsx turns it into sentences.
export function think(index, question, last = null) {
  const text = joinSame(question)
  if (!/[\p{L}\p{N}]/u.test(text)) return { type: 'empty' }
  if (GREETING.test(text)) return { type: 'hello' }
  if (WHO.test(text)) return { type: 'who' }
  if (CHEAT.test(text) && TASK.test(text)) return { type: 'cheat' }

  const words = wordsOf(question)
  const topic = words.filter((word) => !NOT_TOPIC.has(word))
  const wantsExample = words.includes('example')
  if (THANKS.test(text) && !good(search(index, topic)[0] ?? { cover: 0 })) return { type: 'thanks' }

  // A part of the syllabus: "chapter 3" or "2.2".
  const code = text.match(/ ([1-5]\.\d)(?:\.\d)? /)?.[1]
  const chapter = Number(text.match(/ chapter (?:ke )?([1-9]) /)?.[1]) || null
  const left = topic.filter((word) => word !== 'chapter' && !/^[\d.]+$/.test(word) && !['note', 'subtopic', 'subtopik', 'content', 'kandungan'].includes(word))
  if (code && left.length === 0) return { type: 'subtopic', subtopic: code }
  if (chapter && left.filter((word) => !PRACTISE_WORDS.has(word)).length === 0) return { type: 'chapter', chapter }

  // "example?" after an answer is about that answer.
  if (topic.length === 0) {
    if (last && wantsExample) {
      const example = exampleIn(last, index)
      return example ? { type: 'answer', found: [example], others: [], example: true } : { type: 'no-example', found: [last] }
    }
    return { type: 'unclear' }
  }

  if (words.includes('difference')) {
    const sides = text.replace(/ difference /g, ' | ').split(/ (?:and|dan|dengan|with|or|atau|between|antara|\|) /).map(wordsOf).filter((side) => side.length > 0)
    const found = sides.slice(0, 3).map((side) => search(index, side, isLesson)[0]).filter((hit) => hit && good(hit)).map(({ entry }) => entry)
    if (new Set(found.map(({ id }) => id)).size > 1) return { type: 'compare', found: [...new Set(found)], others: [] }
  }

  // "a game about phishing"
  if (PRACTISE.test(text)) {
    const about = topic.filter((word) => !PRACTISE_WORDS.has(word))
    const kind = KINDS.find(([pattern]) => pattern.test(text))?.[1]
    const lesson = about.length > 0 && search(index, about, isLesson)[0]
    const guide = search(index, topic, (entry) => entry.kind === 'guide')[0]
    if (lesson && good(lesson) && !(guide && good(guide) && guide.score > lesson.score)) {
      const wanted = (entry) => isActivity(entry) && (!kind || entry.kind === kind)
      const named = search(index, about, wanted).filter(good).map(({ entry }) => entry)
      const near = index.entries.filter((entry) => wanted(entry) && entry.subtopic === lesson.entry.subtopic)
      const activities = [...new Set([...named, ...near])].slice(0, 5)
      if (activities.length > 0) return { type: 'activities', found: [lesson.entry], activities }
    }
  }

  const hits = search(index, topic)
  // A lesson explains more than the name of a lab or a game.
  const best = (hits[0] && isActivity(hits[0].entry) && hits.find((hit) => !isActivity(hit.entry) && good(hit))) || hits[0]
  if (!best || !good(best)) {
    const maybe = hits.filter(({ cover }) => cover >= 0.45).slice(0, 3).map(({ entry }) => entry)
    return { type: 'unknown', others: maybe }
  }
  const others = hits.slice(0, 9).filter((hit) => hit !== best && good(hit) && hit.score > best.score * 0.5).map(({ entry }) => entry)
  if (wantsExample) {
    const example = exampleIn(best.entry, index)
    if (example) return { type: 'answer', found: [example], others, example: true }
  }
  return { type: isActivity(best.entry) ? 'activities' : 'answer', found: [best.entry], activities: isActivity(best.entry) ? [best.entry, ...others.filter(isActivity)].slice(0, 5) : [], others }
}
