import { dateLocale, t } from '../lang'
import { ALL_GAMES } from '../games'
import { TOOLS } from '../simTools'
import { chapterOf } from '../syllabus'
import { lecturerSpace } from './rpc'
import { LIKERT } from './survey'

// The numbers of the reports: supabase/reports.sql.
export async function fetchReport(name, values) {
  const result = await lecturerSpace(name, values, 'supabase/reports.sql')
  return { ...result, at: new Date() }
}

export const sum = (values) => values.reduce((total, value) => total + value, 0)
export const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null)
export const mean = (values) => (values.length ? Math.round(sum(values) / values.length) : null)
export const percentText = (value) => (value === null ? '–' : `${value}%`)

// 24 Dec 2026, 14:05
export const when = (at) => (at ? new Date(at).toLocaleString(dateLocale('en-GB'), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–')
// 2026-12-24 14:05, which Excel reads as a date
const cellTime = (at) => (at ? new Date(at).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' }) : '')

export const GENDER = { female: 'Female', male: 'Male' }

const starsOf = (levels) => levels * 3
export const ALL_STARS = sum(ALL_GAMES.map((game) => starsOf(game.levels)))

// Every activity as columns (chapters or tools) with the most that one student can reach,
// and of: how much of it a student has. A quiz is a score, so its average counts only the quizzes that were taken.
export const ACTIVITIES = [
  { id: 'notes', icon: '📖', name: 'Notes', title: 'Notes progress', unit: 'chapters', done: true },
  { id: 'missions', icon: '📂', name: 'Case studies', title: 'Case study progress', unit: 'chapters', done: true },
  { id: 'quiz', icon: '🧠', name: 'Chapter quizzes', title: 'Best quiz scores', unit: '%', score: true },
  { id: 'tests', icon: '🏆', name: 'Tests', title: 'Test results', unit: '%', score: true },
  { id: 'practice', icon: '🧩', name: 'Quiz Games', title: 'Quiz Games progress', unit: 'questions' },
  { id: 'labs', icon: '🧪', name: 'Cyber Labs', title: 'Lab progress', unit: 'labs' },
  { id: 'sims', icon: '🖥️', name: 'Tool Simulator', title: 'Tool Simulator progress', unit: 'labs' },
  { id: 'games', icon: '🎮', name: 'Cyber Games', title: 'Game scores', unit: 'stars' },
]

const SOURCES = {
  notes: { most: () => 1, of: (student, n) => (student.notes.includes(n) ? 1 : 0) },
  missions: { most: () => 1, of: (student, n) => (student.missions.includes(n) ? 1 : 0) },
  quiz: { most: () => 100, of: (student, n) => student.quiz[n]?.percent ?? null },
  practice: {
    most: (data, n) => sum(data.levels.filter((row) => row.topic === n).map((row) => row.total)),
    of: (student, n) => sum(student.practice.filter((row) => row.topic === n).map((row) => row.count)),
  },
  labs: {
    most: (data, n) => data.labs.filter((lab) => lab.topic === n).length,
    of: (student, n, data) => data.labs.filter((lab) => lab.topic === n && student.labs.includes(lab.id)).length,
  },
  games: {
    most: (data, n) => sum(ALL_GAMES.filter((game) => chapterOf(game.subtopic) === n).map((game) => starsOf(game.levels))),
    of: (student, n) => sum(ALL_GAMES.filter((game) => chapterOf(game.subtopic) === n).map((game) => student.games[game.id] ?? 0)),
  },
}

const gameOf = (id) => ALL_GAMES.find((game) => game.id === id)

const ONCE = ['pre', 'post']

// When the student started and finished the part of one column: { start, end }.
// The first start and the last end; for a quiz the attempt with the best score, or the one that is still open.
function timeOf(activity, student, key) {
  const own = student.attempts.filter((entry) => entry.kind === activity.id && (
    activity.id === 'sims' || activity.id === 'tests' ? entry.item : activity.id === 'games' ? chapterOf(gameOf(entry.item)?.subtopic ?? '') : entry.topic) === key)
  if (own.length === 0) return {}
  if (activity.score) {
    // The newest comes first. It is the one that counts for a pre-test and a post-test.
    if (ONCE.includes(key)) {
      const { started, finished } = own.find((entry) => entry.finished) ?? own[0]
      return { start: started, end: finished }
    }
    const { started, finished } = own.reduce((best, entry) => ((entry.score ?? -1) >= (best.score ?? -1) ? entry : best))
    return { start: started, end: finished }
  }
  return { start: own.at(-1).started, end: latest(own.map((entry) => entry.finished)) }
}

const latest = (times) => times.reduce((last, time) => (time && (!last || new Date(time) > new Date(last)) ? time : last), undefined)
export const lastOf = (student) => latest(student.attempts.flatMap(({ started, finished }) => [started, finished]))

// One activity of a class: { columns: [{ name, title, most, percent }], rows: [{ student, values, times, total, percent }], most, percent }
export function measure(activity, data) {
  const { students } = data
  const columns = activity.id === 'tests'
    ? (data.tests ?? []).map(({ id, title }) => ({ key: id, name: title, title, most: 100, of: (student) => student.tests?.[id]?.percent ?? null }))
    : activity.id === 'sims' ? TOOLS.map((tool) => {
      const labs = data.sims.filter((lab) => lab.tool === tool.id)
      return { key: tool.id, name: tool.name, title: tool.name, most: labs.length, of: (student) => labs.filter((lab) => student.sims.includes(lab.id)).length }
    })
    : data.topics.map(({ number, title }) => ({
      key: number, name: `Chapter ${number}`, title: `Chapter ${number} · ${title}`,
      most: SOURCES[activity.id].most(data, number), of: (student) => SOURCES[activity.id].of(student, number, data),
    }))
  const used = columns.filter((column) => column.most > 0)
  const most = sum(used.map((column) => column.most))
  const rows = students.map((student) => {
    const values = used.map((column) => column.of(student))
    const taken = values.filter((value) => value !== null)
    const total = sum(taken)
    const times = used.map((column, i) => {
      const time = timeOf(activity, student, column.key)
      return activity.done && !values[i] ? { start: time.start } : time // some subtopics are not the whole chapter
    })
    return { student, values, times, total, percent: activity.score ? mean(taken) : share(total, most) }
  })
  return {
    activity, rows, most,
    percent: activity.score ? mean(rows.flatMap((row) => row.values.filter((value) => value !== null))) : share(sum(rows.map((row) => row.total)), most * students.length),
    columns: used.map((column, i) => {
      const values = rows.map((row) => row.values[i]).filter((value) => value !== null)
      return { ...column, count: values.filter((value) => value > 0).length, taken: values.length, percent: activity.score ? mean(values) : share(sum(values), column.most * students.length) }
    }),
  }
}

// The pre-test and the post-test of a student: { pre, post, change }, or null when one is missing.
export function growthOf({ tests }) {
  if (!tests?.pre || !tests.post) return null
  return { pre: tests.pre, post: tests.post, change: tests.post.percent - tests.pre.percent }
}

// Every attempt of a student, newest first: { start, end, activity, chapter, name, number, result }
export function logOf(student) {
  const counts = {}
  return [...student.attempts].reverse().map((entry) => {
    const { kind, topic, item, title, score, max, started, finished, again } = entry
    const game = kind === 'games' ? gameOf(item) : null
    const key = [kind, topic, item, title].join()
    counts[key] = (counts[key] ?? 0) + 1
    return {
      student, start: started, end: finished, number: counts[key],
      activity: ACTIVITIES.find(({ id }) => id === kind),
      chapter: topic ?? (game ? chapterOf(game.subtopic) : null),
      name: { notes: `Subtopic ${item}`, practice: LEVELS[item] ?? item, sims: title, games: game?.title ?? item }[kind] ?? title ?? 'Chapter Quiz',
      result: again ? 'Opened again' : !finished ? 'Not finished yet'
        : { quiz: `Score ${score} of ${max}`, tests: `Score ${score} of ${max}`, practice: `${score} new questions solved with ${max ?? score} answers`, games: `${score} stars` }[kind] ?? 'Completed',
    }
  }).reverse()
}
const LEVELS = { easy: 'Easy', intermediate: 'Intermediate', hard: 'Hard' }
export const logOfAll = (students) => students.flatMap(logOf).sort((a, b) => new Date(b.start ?? b.end) - new Date(a.start ?? a.end))

export const measureAll = (data) => Object.fromEntries(ACTIVITIES.map((activity) => [activity.id, measure(activity, data)]))

// How many students are in each part of the scale. A student without anything is counted apart.
const BANDS = [['1–39%', 1, 39], ['40–59%', 40, 59], ['60–79%', 60, 79], ['80–100%', 80, 100]]
export function bandsOf({ activity, rows }) {
  // A quiz that was taken can also give 0%.
  const started = (row) => (activity.score ? row.percent !== null : row.total > 0)
  const least = (from) => (from === 1 && activity.score ? 0 : from)
  return [
    { name: 'Not started', value: rows.filter((row) => !started(row)).length },
    // A little progress can round down to 0%.
    ...BANDS.map(([name, from, to]) => ({
      name: from === 1 && activity.score ? '0–39%' : name,
      value: rows.filter((row) => started(row) && Math.max(row.percent, least(1)) >= least(from) && Math.max(row.percent, least(1)) <= to).length,
    })),
  ]
}

// The learning path of a student: notes, case study and quiz of every chapter.
export function pathOf(student, topics) {
  const done = topics.filter(({ number }) => student.notes.includes(number)).length
    + topics.filter(({ number }) => student.missions.includes(number)).length
    + topics.filter(({ number }) => student.quiz[number]).length
  return share(done, topics.length * 3)
}

// ------------------------------------------------------------------ files for Excel

const head = (texts) => texts.map(t)
const WHO = ['Name', 'Student ID', 'Email']
const who = (student) => [student.name, student.number, student.email]
const timeHeads = (name) => ['Started', 'Finished'].map((word) => `${t(name)} · ${t(word)}`)
const pairs = (values, times) => values.flatMap((value, i) => [value, cellTime(times[i].start), cellTime(times[i].end)])

export const studentRows = (students) => [
  head([...WHO, 'Gender', 'Age', 'Last activity']),
  ...students.map((student) => [...who(student), t(GENDER[student.gender] ?? ''), student.age, cellTime(lastOf(student))]),
]

export const logRows = (list) => [
  head([...WHO, 'Started', 'Finished', 'Activity', 'Chapter', 'Details', 'Attempt', 'Result']),
  ...list.map(({ student, start, end, activity, chapter, name, number, result }) => [...who(student), cellTime(start), cellTime(end), t(activity.name), chapter, t(name), number, t(result)]),
]

export function activityRows(result) {
  const { activity, columns, rows, most } = result
  const tests = activity.id === 'tests' // these also show the change from the pre-test to the post-test
  return [
    head([...WHO, ...columns.flatMap((column) => [activity.done || activity.score ? column.name : `${column.name} (of ${column.most})`, ...timeHeads(column.name)]), ...(activity.score ? [] : [`Total (of ${most})`]), activity.score ? 'Average (%)' : 'Completed (%)', ...(tests ? ['Change from Pre-Test to Post-Test'] : [])]),
    ...rows.map(({ student, values, times, total, percent }) => [...who(student), ...pairs(values, times), ...(activity.score ? [] : [total]), percent, ...(tests ? [growthOf(student)?.change] : [])]),
  ]
}

export const xpRows = (students) => [
  head([...WHO, 'XP', 'Badges']),
  ...students.map((student) => [...who(student), student.xp, student.badges.map(t).join(', ')]),
]

// One row for every student, with a column for every chapter of every activity.
export function wholeRows(data, results) {
  const parts = ACTIVITIES.map(({ id }) => results[id])
  return [
    head([...WHO, 'Gender', 'Age', 'Last activity', 'XP', 'Badges', 'Learning path (%)']).concat(parts.flatMap(({ activity, columns }) => [
      ...columns.flatMap((column) => {
        const name = `${t(activity.name)} · ${t(column.name)}`
        return [`${name}${activity.score ? ' (%)' : activity.done ? '' : ` (${t(`of ${column.most}`)})`}`, ...timeHeads(name)]
      }),
      `${t(activity.name)} (%)`,
    ])),
    ...data.students.map((student, i) => [
      ...who(student), t(GENDER[student.gender] ?? ''), student.age, cellTime(lastOf(student)), student.xp, student.badges.length, pathOf(student, data.topics),
      ...parts.flatMap(({ rows }) => [...pairs(rows[i].values, rows[i].times), rows[i].percent]),
    ]),
  ]
}

export const optionsOf = (question) => (question.kind === 'likert' ? LIKERT.map(t) : question.options)

export function surveyRows(chapters) {
  return [
    head(['Chapter', 'Question', 'Text', 'Type', 'Survey', 'Students', 'Mean', 'SD', 'Difference', 'Students with both surveys', 'Answers']),
    ...chapters.flatMap((chapter) => chapter.questions.flatMap((question) => ['pre', 'post'].filter((phase) => question[phase]).map((phase) => [
      chapter.topic, `Q${question.number}`, question.question, t(question.kind === 'likert' ? 'Agree scale (1 to 5)' : question.correct ? 'Right answers (%)' : 'Choices'),
      phase === 'pre' ? 'Pre' : 'Post', question[phase].n, question[phase].mean, question[phase].sd, question.change?.mean, question.change?.n,
      optionsOf(question).map((text, i) => `${text}: ${countOf(question, phase, i + 1)}`).join('; '),
    ]))),
  ]
}

export const countOf = (question, phase, answer) => question.counts.find((row) => row.phase === phase && row.answer === answer)?.count ?? 0

// ------------------------------------------------------------------ classes and lecturers

export const GROUP_COLUMNS = [
  ['notes', 'Notes'], ['missions', 'Case studies'], ['quiz', 'Chapter quizzes'], ['tests', 'Tests'], ['practice', 'Quiz Games'], ['labs', 'Cyber Labs'],
  ['sims', 'Tool Simulator'], ['games', 'Cyber Games'],
]

// The percentages of a group of classes: one class, or all classes of a lecturer.
export function groupOf(classes, totals) {
  const add = (key) => sum(classes.map((item) => item[key] ?? 0))
  const students = add('students')
  return {
    students,
    notes: share(add('notes'), students * totals.topics),
    missions: share(add('missions'), students * totals.topics),
    quiz: add('quizzes') ? Math.round(add('quiz_sum') / add('quizzes')) : null,
    tests: add('tests') ? Math.round(add('test_sum') / add('tests')) : null,
    practice: share(add('practice'), students * totals.questions),
    labs: share(add('labs'), students * totals.labs),
    sims: share(add('sims'), sum(classes.map((item) => item.students * item.sims_open))),
    games: share(add('stars'), students * ALL_STARS),
    xp: students ? Math.round(add('xp') / students) : null,
  }
}

export const STATUS = { open: 'Open', soon: 'Not open yet', closed: 'Closed', ended: 'Ended' }

export const classRows = (classes, totals) => [
  head(['Class', 'Lecturer', 'Status', 'Students', ...GROUP_COLUMNS.map(([, name]) => name)]).concat(t('Average XP')),
  ...classes.map((item) => {
    const group = groupOf([item], totals)
    return [item.name, item.lecturers.map(({ name }) => name).join(', '), t(STATUS[item.status]), group.students, ...GROUP_COLUMNS.map(([key]) => group[key]), group.xp]
  }),
]

export const classesOf = (classes, lecturerId) => classes.filter((item) => item.lecturers.some(({ id }) => id === lecturerId))

export const lecturerRows = (lecturers, classes, totals) => [
  head(['Lecturer', 'Staff ID', 'Classes', 'Students', ...GROUP_COLUMNS.map(([, name]) => name)]).concat(t('Average XP')),
  ...lecturers.map((lecturer) => {
    const own = classesOf(classes, lecturer.id)
    const group = groupOf(own, totals)
    return [lecturer.name, lecturer.number, own.length, group.students, ...GROUP_COLUMNS.map(([key]) => group[key]), group.xp]
  }),
]
