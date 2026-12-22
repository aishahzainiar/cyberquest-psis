import { ANSWERS, CREATURES, PERMISSIONS, ROLES, TEMPLES } from '../gameLabels'
import { caesar } from './labTools'
import { shopCost } from './shopCost'
import { hasEmptyText } from './content'

const people = (data) => data.people
const items = (data) => data.items
const named = (list) => list.map(({ id, name }) => ({ id, text: name }))

// How the answer of each Cyber Game is written.
//   type     choice: one part, set: some parts (each with a note), map: a label for each part
//   parts    what can be chosen        labels  what each part can get, for a map
//   picks    fixed choices of a field  help    shown above the answer
export const RULES = {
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
}

// Leaves out parts of the answer that are no longer in the level.
export function tidyAnswer(gameId, data, answer) {
  const { type, parts } = RULES[gameId]
  const ids = parts(data).map((part) => part.id)
  if (type === 'choice') return { choice: answer.choice }
  return { [type]: Object.fromEntries(Object.entries(answer[type] ?? {}).filter(([id]) => ids.includes(id))) }
}

// Throws a message when students could not play or finish the level.
export function checkLevelForm(gameId, data, answer) {
  const { type, parts, labels, notes, unique } = RULES[gameId]
  if (hasEmptyText(data)) throw new Error('Some fields of the level are still empty.')
  const all = parts(data)
  if (all.length < 2) throw new Error('The level needs at least 2 choices.')
  if (new Set(all.map((part) => part.id)).size < all.length) throw new Error('Two choices are the same.')
  if (gameId === 'cable' && (data.left.length > 4 || data.left.length !== data.right.length)) throw new Error('Use the same number of items on both sides, 4 at most.')
  if (gameId === 'chat' && data.rounds.some((round) => round.options.length < 2)) throw new Error('Every message needs at least 2 replies.')
  if (type === 'choice' && !all.some((part) => part.id === answer.choice)) throw new Error('Please choose the right answer.')
  if (type === 'map') {
    const chosen = all.map((part) => answer.map[part.id])
    if (all.some((part, i) => !labels(data, part).some((label) => label.id === chosen[i]))) throw new Error('Please choose an answer for every item.')
    if (unique && new Set(chosen).size < chosen.length) throw new Error('Two items have the same answer.')
  }
  if (type === 'set') {
    const chosen = Object.keys(answer.set)
    if (gameId === 'tower' && chosen.length !== 4) throw new Error('Tick exactly 4 strong blocks.')
    if (['office', 'shop'].includes(gameId) && !chosen.length) throw new Error('Tick at least one right answer.')
    if (gameId === 'shop' && shopCost(chosen, data) > data.budget) throw new Error('The right items cost more than the budget.')
    if (notes && Object.values(answer.set).some((note) => !note.trim())) throw new Error('Write a short note for every item that you ticked.')
  }
}
