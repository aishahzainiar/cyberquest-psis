import { ANSWERS, CREATURES, PERMISSIONS, ROLES, TEMPLES } from '../gameLabels'
import { caesar } from './labTools'
import { shopCost } from './shopCost'
import { MODEL_NAMES } from '../arena/modelNames'
import { gameOf, hasEmptyText } from './content'

const people = (data) => data.people
const items = (data) => data.items
const named = (list) => list.map(({ id, name }) => ({ id, text: name }))

const model = MODEL_NAMES
const aimAt = (help) => ({ type: 'set', notes: true, parts: items, help, picks: { model } })
const chooseOne = (list) => ({ type: 'map', parts: items, labels: (data) => named(data[list]), picks: { model } })
const protect = { type: 'map', parts: (data) => data.places.map((place) => ({ id: place.id, text: `${place.name}: ${place.text}` })), labels: (data) => named(data.cards), unique: true, picks: { model } }
const oneTarget = { type: 'choice', parts: (data) => data.options }
const inOrder = { type: 'map', parts: items, labels: (data) => data.items.map((_, i) => ({ id: String(i + 1), text: `Place ${i + 1}` })), unique: true }

// How the answer of each Cyber Game is written.
//   type     choice: one part, set: some parts (each with a note), map: a label for each part
//   parts    what can be chosen        labels  what each part can get, for a map
//   picks    fixed choices of a field  help    shown above the answer
const RULES = {
  phish: {
    type: 'set', notes: true, parts: (data) => data.parts, help: 'Tick every red flag. Tick nothing when the message is safe.',
    picks: { kind: ['from', 'subject', 'text', 'link', 'file'], channel: ['Email', 'SMS', 'Chat'] },
  },
  tower: { type: 'set', parts: (data) => data.blocks.map((text) => ({ id: text, text })), help: 'Tick exactly 4 strong blocks.' },
  kind: { type: 'map', parts: people, labels: () => named(ANSWERS) },
  river: { type: 'choice', parts: (data) => data.options },
  roles: { type: 'map', parts: people, labels: () => named(ROLES) },
  zoo: {
    type: 'choice', parts: (data) => data.options.map((id) => ({ id, text: CREATURES[id]?.[0] ?? id })),
    picks: { options: Object.keys(CREATURES) },
  },
  train: { type: 'map', parts: (data) => data.cars, labels: (data) => data.cars.map((_, i) => ({ id: String(i + 1), text: `Place ${i + 1}` })), unique: true },
  temple: { type: 'map', parts: items, labels: () => TEMPLES.map(([id, text]) => ({ id, text })) },
  cable: { type: 'map', parts: (data) => data.left, labels: (data) => data.right, unique: true },
  office: { type: 'set', notes: true, parts: items, help: 'Tick every danger.' },
  patrol: { type: 'map', parts: (data) => data.packets.map((packet) => ({ id: packet.id, text: `${packet.name}: ${packet.text}` })), labels: () => [{ id: 'allow', text: 'Allow' }, { id: 'block', text: 'Block' }] },
  wheel: { type: 'choice', parts: (data) => Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1), text: `${i + 1}: ${caesar(data.secret, -(i + 1))}` })), help: 'Choose the number of steps that shows the real message.' },
  chat: { type: 'map', parts: (data) => data.rounds, labels: (data, part) => part.options, help: 'Choose the safe reply for each message.' },
  gate: { type: 'set', notes: true, parts: () => PERMISSIONS.map(([id, text]) => ({ id, text })), help: 'Tick only what the app really needs.' },
  shop: { type: 'set', notes: true, parts: (data) => data.items.map((item) => ({ id: item.id, text: `${item.name} (${item.cost} coins)` })), help: 'Tick the items that stop every threat within the budget.' },
  comet: aimAt('Tick every comet that must be destroyed.'),
  justice: aimAt('Tick every comet that must be destroyed.'),
  tricks: aimAt('Tick every trick.'),
  radar: aimAt('Tick everything that the mission asks for.'),
  hats: chooseOne('lanes'),
  dash: chooseOne('lanes'),
  robot: chooseOne('bins'),
  vault: chooseOne('bins'),
  crystal: protect,
  lockdown: protect,
  antidote: oneTarget,
  keyshot: oneTarget,
  battle: oneTarget,
  bridge: { type: 'map', parts: items, labels: (data, part) => named(part.options) },
  claw: aimAt('Tick everything that must come out of the machine.'),
  skybase: inOrder,
  rocket: inOrder,
}

// The name of the way to play: many games can share one.
const boardNow = (gameId) => gameOf(gameId)?.board ?? gameId
export const rulesOf = (gameId) => RULES[boardNow(gameId)]

// Leaves out parts of the answer that are no longer in the level.
export function tidyAnswer(gameId, data, answer) {
  const { type, parts } = rulesOf(gameId)
  const ids = parts(data).map((part) => part.id)
  if (type === 'choice') return { choice: answer.choice }
  return { [type]: Object.fromEntries(Object.entries(answer[type] ?? {}).filter(([id]) => ids.includes(id))) }
}

// Throws a message when students could not play or finish the level.
export function checkLevelForm(gameId, data, answer) {
  const { type, parts, labels, notes, unique } = rulesOf(gameId)
  const board = boardNow(gameId)
  if (hasEmptyText(data)) throw new Error('Some fields of the level are still empty.')
  const all = parts(data)
  if (all.length < 2) throw new Error('The level needs at least 2 choices.')
  if (new Set(all.map((part) => part.id)).size < all.length) throw new Error('Two choices are the same.')
  if (board === 'cable' && (data.left.length > 4 || data.left.length !== data.right.length)) throw new Error('Use the same number of items on both sides, 4 at most.')
  if (board === 'chat' && data.rounds.some((round) => round.options.length < 2)) throw new Error('Every message needs at least 2 replies.')
  if (['hats', 'dash', 'robot', 'vault'].includes(board)) {
    const { length } = data.lanes ?? data.bins
    if (length < 2 || length > 4) throw new Error('Use 2 to 4 lanes or boxes.')
  }
  if (board === 'bridge' && data.items.some((item) => item.options.length !== 2)) throw new Error('Every question needs 2 answers.')
  if (data.places && data.cards.length < data.places.length) throw new Error('Every place needs its own protection.')
  if (type === 'choice' && !all.some((part) => part.id === answer.choice)) throw new Error('Please choose the right answer.')
  if (type === 'map') {
    const chosen = all.map((part) => answer.map[part.id])
    if (all.some((part, i) => !labels(data, part).some((label) => label.id === chosen[i]))) throw new Error('Please choose an answer for every item.')
    if (unique && new Set(chosen).size < chosen.length) throw new Error('Two items have the same answer.')
  }
  if (type === 'set') {
    const chosen = Object.keys(answer.set)
    if (board === 'tower' && chosen.length !== 4) throw new Error('Tick exactly 4 strong blocks.')
    if (['office', 'shop', 'comet', 'justice', 'tricks', 'radar', 'claw'].includes(board) && !chosen.length) throw new Error('Tick at least one right answer.')
    if (board === 'shop' && shopCost(chosen, data) > data.budget) throw new Error('The right items cost more than the budget.')
    if (notes && Object.values(answer.set).some((note) => !note.trim())) throw new Error('Write a short note for every item that you ticked.')
  }
}
