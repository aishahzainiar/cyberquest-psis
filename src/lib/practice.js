import { getLanguage, t } from '../lang'

// The nine question styles of the Quiz Games. See supabase/quiz_games.sql.
export const STYLES = {
  choice: { name: 'Pick the Answer', icon: '🎯', help: 'Choose the right answer.' },
  truefalse: { name: 'True or False', icon: '⚖️', help: 'Is this sentence true?' },
  match: { name: 'Match the Words', icon: '🧩', help: 'Drag each word into its box. You can also tap a word, then a box.' },
  sort: { name: 'Drag and Drop', icon: '📦', help: 'Drag every card into the right box. You can also tap a card, then a box.' },
  blanks: { name: 'Fill in the Blanks', icon: '✏️', help: 'Find the missing words below. Tap a word, or drag it into a blank.' },
  order: { name: 'Put in Order', icon: '🪜', help: 'What comes first? Tap the cards in the right order, or drag them.' },
  scramble: { name: 'Mixed Letters', icon: '🔤', help: 'Tap the letters to spell the word.' },
  pick: { name: 'Find Them All', icon: '🔎', help: 'Tap every right card.' },
  search: { name: 'Word Search', icon: '🔍', help: 'Tap the first and the last letter of a word, or drag over it.' },
}

export const practiceError = (error) => (['PGRST202', '42883', '42P01'].includes(error.code)
  ? 'Quiz Games are not in the database yet. Run the Quiz Games SQL file in Supabase first.'
  : error.message)

function shuffle(list) {
  const next = [...list]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

const BLANK = /\[([^\]]+)\]/g

// The two functions below are for the Content Manager, where the admin already has the answers.
// They do the same as practice_expected and practice_public in the database.
export function expected(style, data) {
  switch (style) {
    case 'choice': return [data.options[data.answer]]
    case 'truefalse': return [String(data.answer)]
    case 'match': return data.pairs.map((pair) => pair[1])
    case 'search': return data.clues.map((clue) => clue[1])
    case 'sort': return data.boxes.flatMap((box) => box.items.map((item) => `${box.name}>${item}`))
    case 'blanks': return [...data.text.matchAll(BLANK)].map((found) => found[1])
    case 'order': return data.items
    case 'scramble': return [data.word]
    default: return data.right
  }
}

function makeGrid(words) {
  const size = Math.max(10, words.length, ...words.map((word) => word.length))
  const letters = 'BCDEFGHJKLMNOPQRSTVWYZ'
  const places = shuffle(Array.from({ length: size }, (_, i) => i))
  const rows = places.map((place) => {
    const word = words[place] ?? ''
    const start = Math.floor(Math.random() * (size - word.length + 1))
    return Array.from({ length: size }, (_, i) => word[i - start] ?? letters[Math.floor(Math.random() * letters.length)]).join('')
  })
  return Math.random() < 0.5 ? rows : rows.map((_, i) => rows.map((row) => row[i]).join(''))
}

export function hideAnswer({ style, data, question }) {
  const base = { style, question }
  const right = expected(style, data)
  switch (style) {
    case 'choice': return { ...base, chips: shuffle(data.options) }
    case 'match': return { ...base, slots: data.pairs.map((pair) => pair[0]), chips: shuffle(right) }
    case 'sort': return { ...base, slots: data.boxes.map((box) => box.name), chips: shuffle(data.boxes.flatMap((box) => box.items)) }
    case 'blanks': return { ...base, parts: data.text.split(/\[[^\]]+\]/), chips: shuffle([...right, ...(data.extra ?? [])]) }
    case 'order': return { ...base, chips: shuffle(data.items) }
    case 'scramble': return { ...base, chips: shuffle([...data.word]) }
    case 'pick': return { ...base, count: right.length, chips: shuffle([...right, ...data.wrong]) }
    case 'search': return { ...base, slots: data.clues.map((clue) => clue[0]), grid: makeGrid(right) }
    default: return base
  }
}

export function checkPractice({ style, data, why }, answer) {
  const want = expected(style, data)
  const right = answer.map((part, i) => (['pick', 'sort'].includes(style) ? want.includes(part) : part === want[i]))
  const solved = right.every(Boolean) && answer.length === want.length
  return { is_correct: solved, right, xp: 0, why: solved ? why : null, answer: solved ? null : want }
}

// The words around the blanks of a sentence. Malay has no "a", "an" or "the", and a sentence can end at the blank.
export function partText(part) {
  if (getLanguage() !== 'ms') return part
  return /^\s*(a|an|the)\s*$/i.test(part) ? '' : t(part).replace(/^\s+(?=[.,:;])/, '')
}
export const blanksText = (text) => text.split(/(\[[^\]]+\])/).map((part) => (part.startsWith('[') ? `[${t(part.slice(1, -1))}]` : partText(part))).join('')

// The right answer as lines to read. Words that students spell stay in English.
export function readAnswer(question, answer) {
  if (question.style === 'match') return answer.map((part, i) => `${t(question.slots[i])} → ${t(part)}`)
  if (question.style === 'search') return answer.map((part, i) => `${t(question.slots[i])} → ${part}`)
  if (question.style === 'sort') return question.slots.map((slot) => `${t(slot)}: ${answer.filter((part) => part.startsWith(`${slot}>`)).map((part) => t(part.slice(slot.length + 1))).join(', ')}`)
  if (question.style === 'order') return answer.map((part, i) => `${i + 1}. ${t(part)}`)
  if (question.style === 'truefalse') return [t(answer[0] === 'true' ? 'True' : 'False')]
  if (question.style === 'scramble') return answer
  return [answer.map((part) => t(part)).join(', ')]
}
