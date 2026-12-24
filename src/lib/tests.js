import { lecturerSpace } from './rpc'
import { topicCard } from '../topicCards'

const FILE = 'supabase/tests.sql'
export const fetchTests = () => lecturerSpace('test_list', undefined, FILE)
export const startTest = (id) => lecturerSpace('start_test', { p_test: id }, FILE)
export const submitTest = (attempt, answers) => lecturerSpace('submit_test', { p_attempt: attempt, p_answers: answers }, FILE)
export const allowTestAgain = (test, student, classId) => lecturerSpace('allow_test_again', { p_test: test, p_student: student, p_class: classId }, FILE)

// The pre-test and the post-test: taken once, and without the right answers.
export const isOnce = (test) => test.kind === 'pre' || test.kind === 'post'

export function lookOf(test) {
  const card = test.kind === 'chapter' ? topicCard(test.topic) : null
  if (card) return { picture: card.hero.picture, color: card.color, about: card.title }
  return {
    pre: { picture: '🎯', color: 'purple', about: 'What do you know already? Take it before you start to learn.' },
    all: { picture: '🌍', color: 'cyan', about: 'Questions from all five chapters. Are you ready?' },
    post: { picture: '🏆', color: 'yellow', about: 'Take it at the end, and see how much you have learned.' },
  }[test.kind] ?? { picture: '📝', color: 'purple', about: '' }
}

// soon: no questions yet. locked: the pre-test comes first. closed: taken, and it can be taken only once.
// now: somebody is in the middle of it. again: can be taken again. Lecturers and admins can open everything.
export function stateOf(test, tests, student) {
  if (test.questions === 0) return 'soon'
  if (test.open) return 'now'
  if (student && isOnce(test)) {
    if (test.result && !test.again) return 'closed'
    if (test.kind === 'post' && !tests.find(({ kind }) => kind === 'pre')?.result) return 'locked'
  }
  return test.result ? 'again' : 'new'
}

export const STATE_TEXT = { soon: 'Coming soon', locked: 'Take the Pre-Test first', now: 'Not finished yet', closed: '✓ Done', again: '✓ Done', new: 'Ready' }
