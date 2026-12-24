import { supabase } from '../lib/supabase'
import { addContent, keyOf, wordOf } from '../lang'
import { ALL_GAMES } from '../games'
import { SCENES } from '../scenes/list'
import { TOOLS } from '../simTools'
import { ALL_SUBTOPICS, subtopicPath } from '../syllabus'
import { activityEntries, noteEntries, textsOf } from './entries'
import { GUIDE } from './guide'
import { makeIndex } from './brain'

const BATCH = 200

async function fetchMalay(texts) {
  const keys = [...new Set(texts.map(keyOf))]
  const parts = []
  for (let start = 0; start < keys.length; start += BATCH) parts.push(supabase.rpc('translate', { p_texts: keys.slice(start, start + BATCH) }))
  // Without the Malay, BYTE still finds the English notes.
  return Object.assign({}, ...(await Promise.all(parts)).map(({ data }) => data ?? {}))
}

// Everything that BYTE may answer from. profile is null for a visitor, who sees no notes.
// Questions of quizzes, tests and labs are never here.
export async function makeLibrary(profile) {
  const role = profile?.role ?? 'visitor'
  const home = profile ? `/${role}` : '/student'
  const guide = GUIDE.filter((item) => !item.for || item.for.includes(role)).map((item) => ({
    ...item, kind: 'guide', path: item.path?.replace('{home}', home), malay: { title: wordOf(item.title) ?? '', body: item.body.split('\n').map((line) => wordOf(line) ?? '').join('\n') },
  }))
  const activities = [
    ...SCENES.map((scene) => ({ ...scene, kind: '3D Simulation' })),
    ...TOOLS.map((tool) => ({ subtopic: '3.6', path: `${home}/simulators`, picture: tool.picture, kind: 'Tool Simulator', title: tool.name, tagline: tool.use })),
    ...ALL_GAMES.map((game) => ({ ...game, path: `/student/games/${game.path}`, kind: 'Cyber Game' })),
  ]
  const lessons = ALL_SUBTOPICS.map(({ code, name, aim, points }) => ({
    id: code, kind: 'subtopic', title: name, body: aim, subtopic: code, path: subtopicPath(code),
    more: points.flatMap(([, title, parts]) => [title, ...parts]).join(' '), malay: { title: wordOf(name) ?? '', body: '' },
  }))
  if (!profile) return { index: makeIndex([...guide, ...lessons, ...activityEntries(activities, wordOf)]), notes: false }

  const [topics, labs] = await Promise.all([
    supabase.from('topics').select('topic_number, learning_notes(title, content, note_order, subtopic)').eq('is_active', true).order('topic_number'),
    supabase.from('cyber_labs').select('id, title, tagline, picture, subtopic').order('lab_number'),
  ])
  if (topics.error) return { error: true, index: makeIndex([...guide, ...lessons, ...activityEntries(activities, wordOf)]), notes: false }

  const notes = topics.data.flatMap(({ learning_notes: rows }) => [...rows].sort((a, b) => a.note_order - b.note_order)).filter(({ subtopic }) => subtopic)
  activities.push(...(labs.data ?? []).map((lab) => ({ ...lab, path: `/student/labs/${lab.id}`, kind: 'Cyber Lab' })))
  const malay = await fetchMalay([...textsOf(notes), ...(labs.data ?? []).flatMap(({ title, tagline }) => [title, tagline ?? ''])].filter(Boolean))
  addContent(malay) // the answers are shown in Malay at once
  const find = (text) => malay[keyOf(text)] ?? wordOf(text)
  return { index: makeIndex([...guide, ...noteEntries(notes, find), ...activityEntries(activities, find)]), notes: true }
}
