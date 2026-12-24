import { ALL_GAMES } from '../games'
import { MODES, toolOf, TOOLS } from '../simTools'
import { PEOPLE } from '../summitPeople'
import { blanksText, STYLES } from './practice'
import { supabase } from './supabase'

export const TYPE_NAMES = {
  mcq: 'Multiple choice',
  scenario_mcq: 'Multiple choice with a story',
  true_false: 'True or false',
  fill_blank: 'Fill in the blank',
  matching: 'Matching',
  drag_drop: 'Sort into groups',
  arrange_order: 'Put in order',
}

const modeName = (id) => MODES.find((mode) => mode.id === id)?.name ?? id
const firstText = (data) => data.title || data.question || data.name || data.fact || data.clue || data.place
  || data.clues?.[0] || data.items?.[0]?.text || data.people?.[0]?.text || 'Level'

// Everything the Content Manager can manage. See supabase/content_admin.sql.
//   verify    has its own "verified" mark      hide      can be hidden from students
//   children  what is inside it                 order     can be moved up and down
//   copy      can be copied                     add       has an empty form for a new one
export const KINDS = {
  topic: {
    name: 'Chapter', plural: 'Chapters', icon: '🗺️', verify: true, hide: true, add: true, children: ['note', 'pop', 'mission', 'question', 'practice'],
    title: (row) => row.title, detail: (row) => `Chapter ${row.topic_number}`,
  },
  note: {
    name: 'Note', plural: 'Notes', icon: '📖', verify: true, order: true, add: true,
    title: (row) => row.title, detail: (row, index) => `${row.subtopic} · Note ${index + 1}`,
  },
  pop: {
    name: 'Pop Quiz', plural: 'Pop Quizzes', icon: '⚡', verify: true, add: true,
    title: (row) => row.question, detail: (row) => `After note ${row.after_note}`,
  },
  mission: {
    name: 'Case Study', plural: 'Case Studies', icon: '📂', verify: true, hide: true, add: true, copy: true, children: ['step'],
    title: (row) => row.title, detail: (row) => `${row._children} decisions · ${row.xp_reward} XP`,
  },
  step: {
    name: 'Decision', plural: 'Decisions', icon: '🔀', order: true, add: true,
    title: (row) => row.question, detail: (row, index) => `Decision ${index + 1}`,
  },
  question: {
    name: 'Question', plural: 'Quiz Questions', icon: '🧠', verify: true, hide: true, order: true, add: true, copy: true,
    title: (row) => row.question_text, detail: (row, index) => `${row.subtopic} · Question ${index + 1} · ${TYPE_NAMES[row.question_type] ?? row.question_type}`,
  },
  practice: {
    name: 'Quiz Game Question', plural: 'Quiz Games', icon: '🧩', verify: true, hide: true, add: true, copy: true,
    title: (row) => (row.style === 'blanks' ? blanksText(row.data.text) : row.question), detail: (row) => `${row.subtopic} · ${modeName(row.level)} · ${STYLES[row.style]?.name ?? row.style}`,
  },
  level: {
    name: 'Level', plural: 'Game Levels', icon: '🎮', verify: true, hide: true, add: true, copy: true,
    title: (row) => firstText(row.level_data), detail: (row) => ['Easy', 'Medium', 'Hard'][row.difficulty - 1] ?? `Difficulty ${row.difficulty}`,
  },
  summit: {
    name: 'Message', plural: 'Signal Summit Messages', icon: '🏔️', verify: true, hide: true, add: true, copy: true,
    title: (row) => row.message, detail: (row) => `For: ${PEOPLE[row.correct_person]?.name ?? row.correct_person}`,
  },
  lab: {
    name: 'Lab', plural: 'Cyber Labs', icon: '🧪', verify: true, hide: true, copy: true, children: ['lab_task'],
    title: (row) => row.title, detail: (row) => `${row.subtopic} · Lab ${row.lab_number} · ${row.level} · ${row._children} tasks`,
  },
  lab_task: {
    name: 'Task', plural: 'Tasks', icon: '✅', order: true, add: true,
    title: (row) => row.title, detail: (row) => `Task ${row.task_number}`,
  },
  sim: {
    name: 'Simulator Lab', plural: 'Tool Simulator', icon: '🖥️', verify: true, hide: true, copy: true, children: ['sim_task'],
    title: (row) => row.title, detail: (row) => `${toolOf(row.tool)?.name} · ${modeName(row.mode)} · Lab ${row.lab_number} · ${row._children} activities`,
  },
  sim_task: {
    name: 'Activity', plural: 'Activities', icon: '✅', order: true, add: true,
    title: (row) => row.title, detail: (row) => `Activity ${row.task_number}`,
  },
  test_question: {
    name: 'Test Question', plural: 'Test Questions', icon: '🏆', verify: true, hide: true, order: true, add: true,
    title: (row) => row.question_text, detail: (row, index) => `Chapter ${row.topic_number} · Question ${index + 1}`,
  },
  class_game: {
    name: 'Class Game', plural: 'Class Games by Lecturers', icon: '👩‍🏫', verify: true, copy: true,
    title: (row) => row.title, detail: (row) => `By ${row._owner} · ${row._children} questions`,
  },
}

// The questions of the Test Zone, in the order of the tests. The pre-test and the post-test share theirs.
export const TEST_SETS = [
  { id: 'prepost', title: 'Pre-Test and Post-Test', picture: '🎯' },
  ...[1, 2, 3, 4, 5].map((number) => ({ id: `ch${number}`, title: `Test Chapter ${number}`, picture: '📝', chapter: number })),
  { id: 'all', title: 'Test for All Chapters', picture: '🌍' },
]
export const testSetOf = (id) => TEST_SETS.find((set) => set.id === id)

export const gameOf = (id) => ALL_GAMES.find((game) => game.id === id)
export { ALL_GAMES, MODES, TOOLS }

export async function fetchItems(kind, { parent = null, id = null } = {}) {
  const { data, error } = await supabase.rpc('content_items', { p_kind: kind, p_parent: parent, p_id: id })
  return { items: data, error }
}

// 42883 and PGRST202: supabase/content_admin.sql has not been run yet. 42P01: the content has not.
export function contentError(error) {
  if (['42883', 'PGRST202'].includes(error.code)) return 'The Content Manager is not in the database yet. Run supabase/content_admin.sql first.'
  if (error.code === '42P01') return 'This content is not in the database yet. Run its SQL file first.'
  return error.message
}

const LETTERS = [...'abcdefghijklmnopqrstuvwxyz']

// A short id that the other items do not use, in the same style: a, b, c / A, B, C / 1, 2, 3.
export function newId(used, style = used[0] ?? 'a') {
  if (/^\d+$/.test(style)) return String(Math.max(0, ...used.map(Number).filter(Number.isFinite)) + 1)
  const letters = style === style.toUpperCase() ? LETTERS.map((letter) => letter.toUpperCase()) : LETTERS
  return letters.find((letter) => !used.includes(letter)) ?? `x${used.length + 1}`
}

const KEEP = ['id', 'kind', 'picture', 'model', 'cost', 'budget', 'channel']

// The same shape as value, with empty texts, for a new item.
export function blankLike(value, name = '') {
  if (Array.isArray(value)) return value.map((item) => blankLike(item, name))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blankLike(item, key)]))
  return typeof value === 'string' && !KEEP.includes(name) ? '' : value
}

export function hasEmptyText(value) {
  if (typeof value === 'string') return !value.trim()
  return value && typeof value === 'object' ? Object.values(value).some(hasEmptyText) : false
}
