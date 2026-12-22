import { t } from '../lang'

export function isAnswered({ question_type: type, question_data: data }, answer) {
  if (!answer) return false
  if (type === 'fill_blank') return answer.text.trim() !== ''
  if (type === 'matching') return Object.keys(answer.pairs).length === data.left.length
  if (type === 'drag_drop') return Object.keys(answer.placement).length === data.items.length
  return true
}

const textOf = (list, id) => t(list.find((item) => item.id === id)?.text ?? '–')

// Turns a student's answer, or the correct answer, into lines of text.
export function describeAnswer({ question_type: type, question_data: data }, answer) {
  if (!answer) return [t('No answer')]
  switch (type) {
    case 'true_false':
      return [t(answer.value ? 'True' : 'False')]
    case 'fill_blank':
      return [answer.accepted ? t(answer.accepted[0]) : answer.text.trim() || t('No answer')]
    case 'matching':
      return data.left.map((item) => `${t(item.text)} → ${textOf(data.right, answer.pairs[item.id])}`)
    case 'drag_drop':
      return data.items.map((item) => `${t(item.text)} → ${textOf(data.categories, answer.placement[item.id])}`)
    case 'arrange_order':
      return answer.order.map((id, index) => `${index + 1}. ${textOf(data.items, id)}`)
    default:
      return [`${answer.option}. ${textOf(data.options, answer.option)}`]
  }
}
