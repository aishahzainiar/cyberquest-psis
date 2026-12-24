import { checkLevelForm, rulesOf, tidyAnswer } from './gameRules'
import { blankLike, newId, testSetOf } from './content'
import { chapterOf } from '../syllabus'
import { practiceData, practiceForm } from './practiceForm'

// Turns the rows of the database into form values and back. toSave throws a message
// that says what is missing.

const option = (id, text = '', feedback = '') => ({ id, text, feedback })
const twoOptions = () => [option('A'), option('B')]
const need = (value, message) => {
  if (!String(value ?? '').trim()) throw new Error(message)
  return String(value).trim()
}

function checkOptions({ options, correct }, withFeedback) {
  if (options.length < 2) throw new Error('Please write at least 2 answers.')
  if (options.some((item) => !item.text.trim())) throw new Error('Some answers are empty.')
  if (withFeedback && options.some((item) => !item.feedback.trim())) throw new Error('Every answer needs feedback for the student.')
  if (!options.some((item) => item.id === correct)) throw new Error('Please mark the right answer.')
}

// Two or more different texts must not be in the right order already.
function mixed(items, order) {
  if (items.map((item) => item.id).join() !== order.join() || items.length < 2) return items
  return [...items.slice(1), items[0]]
}

const plain = (...fields) => ({
  toForm: (row) => Object.fromEntries(fields.map(([key, , start = '']) => [key, row?.[key] ?? start])),
  toSave: (form) => Object.fromEntries(fields.map(([key, name]) => [key,
    typeof form[key] === 'number' ? wholeNumber(form[key], name) : need(form[key], `Please fill in: ${name}.`)])),
})
function wholeNumber(value, name) {
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a whole number from 1.`)
  return value
}

// The database chooses the subtopic when it is empty.
const withSubtopic = ({ toForm, toSave }) => ({
  toForm: (row, context) => ({ ...toForm(row, context), subtopic: row?.subtopic ?? '' }),
  toSave: (form, context) => ({ ...toSave(form, context), subtopic: form.subtopic || null }),
})

const task = {
  toForm: (row) => ({
    title: row?.title ?? '', instruction: row?.instruction ?? '', hint: row?.hint ?? '', why: row?.why ?? '',
    typed: !row?.answer?.state,
    accepted: row?.answer?.text ?? [''],
    state: Object.entries(row?.answer?.state ?? {}).map(([key, value]) => ({ key, value })),
  }),
  toSave(form) {
    const texts = plain(['title', 'Title'], ['instruction', 'Instruction'], ['hint', 'Hint'], ['why', 'Explanation']).toSave(form)
    if (form.typed) {
      const accepted = [...new Set(form.accepted.map((text) => text.trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean))]
      if (!accepted.length) throw new Error('Please write at least one accepted answer.')
      return { ...texts, check_keys: null, answer: { text: accepted } }
    }
    const state = form.state.filter((item) => item.key.trim())
    if (!state.length) throw new Error('Please write what the student must do.')
    return {
      ...texts,
      check_keys: state.map((item) => item.key.trim()),
      answer: { state: Object.fromEntries(state.map((item) => [item.key.trim(), item.value.trim()])) },
    }
  },
}

export const FORMS = {
  topic: {
    toForm: (row) => ({ title: row?.title ?? '', description: row?.description ?? '' }),
    toSave: (form) => ({ title: need(form.title, 'Please fill in: Title.'), description: form.description.trim() }),
  },
  note: withSubtopic(plain(['title', 'Title'], ['content', 'Content'])),
  mission: plain(['title', 'Title'], ['description', 'Story'], ['xp_reward', 'XP', 50]),

  pop: {
    toForm: (row) => ({
      after_note: row?.after_note ?? '', question: row?.question ?? '',
      options: row?.options.map((item) => option(item.id, item.text, item.feedback)) ?? twoOptions(), correct: row?.correct_option ?? 'A',
    }),
    toSave(form) {
      need(form.question, 'Please write the question.')
      if (!form.after_note) throw new Error('Please choose the note before this pop quiz.')
      checkOptions(form, true)
      return { after_note: Number(form.after_note), question: form.question.trim(), options: form.options, correct_option: form.correct }
    },
  },

  step: {
    toForm: (row) => ({
      situation: row?.situation ?? '', question: row?.question ?? '',
      options: row?.options.map((item) => option(item.id, item.text, row.feedback[item.id])) ?? twoOptions(), correct: row?.correct_option ?? 'A',
    }),
    toSave(form) {
      need(form.situation, 'Please write the situation.')
      need(form.question, 'Please write the question.')
      checkOptions(form, true)
      return {
        situation: form.situation.trim(), question: form.question.trim(),
        options: form.options.map(({ id, text }) => ({ id, text })), correct_option: form.correct,
        feedback: Object.fromEntries(form.options.map(({ id, feedback }) => [id, feedback])),
      }
    },
  },

  question: withSubtopic({
    toForm(row) {
      const data = row?.question_data ?? {}
      const answer = row?._answer ?? {}
      const right = answer.pairs ?? answer.placement ?? {}
      return {
        question_type: row?.question_type ?? 'mcq', question_text: row?.question_text ?? '', bloom_level: row?.bloom_level ?? 'C1',
        marks: Number(row?.marks ?? 1), explanation: row?._explanation ?? '', scenario: data.scenario ?? '',
        options: data.options?.map((item) => option(item.id, item.text)) ?? [...twoOptions(), option('C'), option('D')], correct: answer.option ?? 'A',
        value: answer.value ?? true,
        accepted: answer.accepted ?? [''],
        groups: data.right ?? data.categories ?? [{ id: 'A', text: '' }, { id: 'B', text: '' }],
        items: (data.left ?? (data.categories && data.items) ?? [{ id: '1', text: '' }, { id: '2', text: '' }]).map((item) => ({ ...item, group: right[item.id] ?? '' })),
        order: answer.order?.map((id) => data.items.find((item) => item.id === id)) ?? [{ id: '1', text: '' }, { id: '2', text: '' }],
        shown: answer.order ? data.items.map((item) => item.id) : [],
      }
    },
    toSave(form) {
      const type = form.question_type
      const values = {
        question_type: type, question_text: need(form.question_text, 'Please write the question.'),
        bloom_level: form.bloom_level, marks: wholeNumber(form.marks, 'Marks'), _explanation: form.explanation.trim(),
      }
      const texts = (list) => {
        if (list.length < 2) throw new Error('Please write at least 2 items.')
        if (list.some((item) => !item.text.trim())) throw new Error('Some items are empty.')
        return list.map(({ id, text }) => ({ id, text: text.trim() }))
      }
      if (type === 'mcq' || type === 'scenario_mcq') {
        checkOptions(form)
        // The letters are shown to students, so they always go A, B, C, D.
        const letters = form.options.map((_, i) => 'ABCDEFGH'[i])
        return {
          ...values,
          question_data: {
            ...(type === 'scenario_mcq' ? { scenario: need(form.scenario, 'Please write the story.') } : {}),
            options: form.options.map((item, i) => ({ id: letters[i], text: item.text.trim() })),
          },
          _answer: { option: letters[form.options.findIndex((item) => item.id === form.correct)] },
        }
      }
      if (type === 'true_false') return { ...values, question_data: {}, _answer: { value: form.value } }
      if (type === 'fill_blank') {
        const accepted = form.accepted.map((text) => text.trim().replace(/\s+/g, ' ')).filter(Boolean)
        if (!accepted.length) throw new Error('Please write at least one accepted answer.')
        return { ...values, question_data: {}, _answer: { accepted } }
      }
      if (type === 'arrange_order') {
        const right = texts(form.order)
        const order = right.map((item) => item.id)
        const place = (item) => { const i = form.shown.indexOf(item.id); return i < 0 ? 99 : i }
        return { ...values, question_data: { items: mixed([...right].sort((a, b) => place(a) - place(b)), order) }, _answer: { order } }
      }
      const items = texts(form.items)
      const groups = texts(form.groups)
      if (form.items.some((item) => !groups.some((group) => group.id === item.group))) throw new Error('Please choose the right answer for every item.')
      const right = Object.fromEntries(form.items.map((item) => [item.id, item.group]))
      return type === 'matching'
        ? { ...values, question_data: { left: items, right: mixed(groups, items.map((item) => right[item.id])) }, _answer: { pairs: right } }
        : { ...values, question_data: { categories: groups, items }, _answer: { placement: right } }
    },
  }),

  test_question: {
    toForm: (row, { parent }) => ({
      question_text: row?.question_text ?? '', topic_number: row?.topic_number ?? testSetOf(parent)?.chapter ?? 1,
      options: row?.options.map((item) => option(item.id, item.text)) ?? [...twoOptions(), option('C'), option('D')], correct: row?.correct_option ?? 'A', why: row?.why ?? '',
    }),
    toSave(form) {
      checkOptions(form)
      const letters = form.options.map((_, i) => 'ABCDEFGH'[i])
      return {
        question_text: need(form.question_text, 'Please write the question.'), topic_number: Number(form.topic_number),
        options: form.options.map((item, i) => ({ id: letters[i], text: item.text.trim() })),
        correct_option: letters[form.options.findIndex((item) => item.id === form.correct)], why: need(form.why, 'Please write the explanation.'),
      }
    },
  },

  practice: withSubtopic({
    toForm: (row) => ({
      level: row?.level ?? 'easy', style: row?.style ?? 'choice', question: row?.question ?? '', why: row?.why ?? '',
      ...practiceForm(row?.data ?? {}),
    }),
    toSave: (form) => ({
      level: form.level, style: form.style, question: need(form.question, 'Please write the question.'),
      data: practiceData(form), why: need(form.why, 'Please write the explanation.'),
    }),
  }),

  level: {
    // A new level gets the shape of another level of the same game.
    toForm: (row, { rows, parent }) => ({
      difficulty: row?.difficulty ?? 1,
      level_data: row?.level_data ?? blankLike(rows[0]?.level_data ?? {}),
      answer: row?.answer ?? (rulesOf(parent).type === 'choice' ? { choice: '' } : { [rulesOf(parent).type]: {} }),
      why: row?.why ?? '', careful: row?.careful ?? '',
    }),
    toSave(form, { parent }) {
      const data = parent === 'wheel' ? { ...form.level_data, secret: form.level_data.secret.toUpperCase() } : form.level_data
      const answer = tidyAnswer(parent, data, form.answer)
      checkLevelForm(parent, data, answer)
      return {
        difficulty: Number(form.difficulty), level_data: data, answer,
        why: need(form.why, 'Please write the explanation.'), careful: need(form.careful, 'Please write the hint.'),
      }
    },
  },

  summit: {
    toForm: (row) => ({
      picture: row?.picture ?? '✉️', message: row?.message ?? '', options: row?.options ?? [], correct_person: row?.correct_person ?? '',
      why: row?.why ?? '', careful: row?.careful ?? '',
    }),
    toSave(form) {
      const texts = plain(['message', 'Message'], ['why', 'Explanation'], ['careful', 'Hint']).toSave(form)
      if (form.options.length !== 3) throw new Error('Please tick exactly 3 people.')
      if (!form.options.includes(form.correct_person)) throw new Error('Please choose the right person.')
      return { ...texts, picture: form.picture, options: form.options, correct_person: form.correct_person }
    },
  },

  lab: {
    toForm: (row) => ({ ...row }),
    toSave: (form) => ({
      ...plain(['title', 'Title'], ['tagline', 'Short text'], ['story', 'Story'], ['level', 'Level'], ['color', 'Colour'], ['minutes', 'Minutes'],
        ['xp_reward', 'XP'], ['subtopic', 'Subtopic']).toSave(form),
      topic_number: chapterOf(form.subtopic), picture: form.picture, world: form.world,
    }),
  },
  sim: {
    toForm: (row) => ({ ...row }),
    toSave: (form) => ({
      ...plain(['title', 'Title'], ['tagline', 'Short text'], ['story', 'Story'], ['mode', 'Mode'], ['minutes', 'Minutes'], ['xp_reward', 'XP']).toSave(form),
      picture: form.picture, world: form.world,
    }),
  },
  lab_task: task,
  sim_task: task,
}

export const addTo = (list) => [...list, { ...list[0], id: newId(list.map((item) => item.id)), text: '', ...('feedback' in (list[0] ?? {}) ? { feedback: '' } : {}), ...('group' in (list[0] ?? {}) ? { group: '' } : {}) }]
