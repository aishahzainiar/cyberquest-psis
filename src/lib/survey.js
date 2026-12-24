import { supabase } from './supabase'
import { t } from '../lang'

// The research surveys: supabase/surveys.sql.
export const PHASES = { pre: 'Pre-Survey', post: 'Post-Survey' }
export const LIKERT = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']

// The types of a question, and the surveys that it is in
export const KINDS = { likert: 'Agree scale (1 to 5)', choice: 'Choices', text: 'Written answer' }
export const TIMES = { both: 'Pre and post', pre: 'Pre only', post: 'Post only' }

export const surveyError = (error) => (['PGRST202', 'PGRST205', '42883'].includes(error.code)
  ? 'The surveys are not in the database yet. Run supabase/surveys.sql in Supabase first.'
  : error.message)

// The open surveys of a student. The learning path also works without them.
export async function fetchSurveys(role) {
  if (role !== 'student') return []
  const { data } = await supabase.rpc('my_surveys')
  return data?.surveys ?? []
}

export const inPhase = (question, phase) => question.phase === 'both' || question.phase === phase

// Every student once in each class, because a student who repeats the course answers again: { code, class_name, late, pre: { answers, submitted_at }, post }
export function byStudent(responses) {
  const students = {}
  for (const { code, class_id, class_name, late, phase, ...row } of responses) {
    const key = `${code} ${class_id ?? ''}`
    const student = students[key] ??= { key, code, late: false }
    student.class_name = class_name ?? student.class_name
    student.late ||= late
    student[phase] = row
  }
  return Object.values(students)
}

// The answer as a number to compare: 1 to 5, or 100 and 0 for right and wrong. Null when there is none.
export function numberOf(question, answers) {
  const value = answers?.[question.id]
  if (value === undefined || value === null) return null
  if (question.kind === 'likert') return value
  return question.kind === 'choice' && question.correct ? (value === question.correct ? 100 : 0) : null
}

// The number of answers, the mean and the standard deviation of a sample.
export function describeNumbers(numbers) {
  const n = numbers.length
  if (n === 0) return { n, mean: null, sd: null }
  const mean = numbers.reduce((sum, x) => sum + x, 0) / n
  return { n, mean, sd: n > 1 ? Math.sqrt(numbers.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (n - 1)) : null }
}

// A spreadsheet would run a text that starts with one of these characters as a formula.
function cell(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return String(value)
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function downloadCsv(name, rows) {
  const text = `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// One row for every student, and one column for every question of each survey: ready for SPSS or Excel.
export function dataRows(questions, students) {
  const columns = ['pre', 'post'].flatMap((phase) => questions.flatMap((question, i) => (inPhase(question, phase) ? [{ phase, question, name: `${phase}_Q${i + 1}` }] : [])))
  const scored = questions.filter((question) => question.kind === 'choice' && question.correct)
  const score = (student, phase) => {
    const asked = scored.filter((question) => inPhase(question, phase))
    return student[phase] && asked.length ? asked.filter((question) => numberOf(question, student[phase].answers) === 100).length : null
  }
  return [
    ['participant', 'class', 'started_before_pre', 'pre_date', 'post_date', ...columns.map(({ name }) => name), ...(scored.length ? ['pre_score', 'post_score'] : [])],
    ...students.map((student) => [
      student.code, student.class_name, student.late ? 1 : 0, student.pre?.submitted_at.slice(0, 10), student.post?.submitted_at.slice(0, 10),
      ...columns.map(({ phase, question }) => student[phase]?.answers[question.id]),
      ...(scored.length ? [score(student, 'pre'), score(student, 'post')] : []),
    ]),
  ]
}

// What every column and number means.
export function codebookRows(questions) {
  return [
    ['question', 'survey', 'type', 'section', 'text', 'values', 'right_answer'],
    ...questions.map((question, i) => [
      `Q${i + 1}`, question.phase === 'both' ? 'pre and post' : question.phase, question.kind, question.section, question.question,
      (question.kind === 'likert' ? LIKERT.map(t) : question.options).map((text, k) => `${k + 1} = ${text}`).join('; '), question.correct,
    ]),
  ]
}
