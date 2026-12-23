import { deskTexts } from './labDesks'
import { splitNote } from './noteBlocks'

// Fields that are not read as sentences, or that must stay the same in every language:
// ids, pictures, the words of a password, a secret message and the letters of a word game.
const SKIP = new Set([
  'id', 'kind', 'picture', 'color', 'level', 'mode', 'style', 'subtopic', 'question_type', 'bloom_level', 'correct_option',
  'correct_person', 'blocks', 'secret', 'word', 'channel', 'world', 'tool', 'check_keys', 'accepted', 'marks', 'map', 'choice', 'model',
])
const isAddress = (text) => !/\s/.test(text) && /[@./\\]/.test(text)

function walk(value) {
  if (typeof value === 'string') return /\p{L}{2}/u.test(value) && !isAddress(value) ? [value] : []
  if (!value || typeof value !== 'object') return []
  if (Array.isArray(value)) return value.flatMap(walk)
  return Object.entries(value).flatMap(([key, item]) => (key.startsWith('_') && key !== '_explanation') || key.endsWith('_id') || SKIP.has(key) ? [] : walk(item))
}

// The texts of an item of the Content Manager, one by one, the way that students see them.
export function contentTexts(kind, row) {
  let texts
  if (kind === 'note') texts = [row.title, ...splitNote(row.content).flatMap(({ title, body, text }) => (text ? [text] : [title.replace(/^\d+\.\s*/, ''), body]))]
  else if (kind === 'practice') {
    const { text, clues, ...data } = row.data
    texts = [
      row.question,
      ...(clues ?? []).map((clue) => clue[0]),
      ...(text ? [...text.split(/\[[^\]]+\]/), ...[...text.matchAll(/\[([^\]]+)\]/g)].map((word) => word[1])] : []),
      ...walk(data), row.why,
    ]
  } else if (kind === 'level') {
    const { options, ...data } = row.level_data
    // The cages of the Malware Zoo are names of the game, not texts.
    texts = [...walk(data), ...(options ?? []).flatMap((option) => (typeof option === 'object' ? walk(option) : [])), ...walk(row.answer), row.why, row.careful]
  } else if (kind === 'summit') texts = [row.message, row.why, row.careful]
  else if (['lab_task', 'sim_task'].includes(kind)) texts = [row.title, row.instruction, row.hint, row.why]
  else if (kind === 'lab') {
    // The names on the buttons and rows of a workspace. Files and logs stay as they are.
    const { flows = [], ports = [], sources = [], messages = [] } = row.world ?? {}
    texts = [...walk(row), ...flows.map((flow) => flow.name), ...[...ports, ...sources].map((item) => item[1]), ...messages.map((item) => item[0]), ...walk(deskTexts(row.world))]
  } else texts = walk(row)
  return [...new Set(texts.filter((text) => typeof text === 'string' && /\p{L}{2}/u.test(text)).map((text) => text.trim()))]
}
