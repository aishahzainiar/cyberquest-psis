// Marks answers on this device, only for previews by an admin, who already has the answers.
// Students are always marked by the database, with the same rules.
const clean = (text) => (text ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

export function checkTask(answer, given) {
  return answer.text
    ? answer.text.includes(clean(given.text))
    : Object.entries(answer.state ?? {}).every(([key, value]) => given.state?.[key] === value)
}

export function checkLevel(answer, given) {
  if (answer.choice !== undefined) return { is_correct: given.choice === answer.choice, found: 0, total: 1, extra: 0 }
  if (answer.map) {
    const pairs = Object.entries(answer.map)
    const found = pairs.filter(([id, label]) => given.map[id] === label).length
    return { is_correct: found === pairs.length, found, total: pairs.length, extra: 0 }
  }
  const total = Object.keys(answer.set).length
  const found = given.set.filter((id) => id in answer.set).length
  const extra = given.set.length - found
  return { is_correct: found === total && extra === 0, found, total, extra }
}

export function checkQuestion({ question_type: type }, answer, given) {
  if (!given) return false
  if (type === 'fill_blank') return answer.accepted.some((text) => text.toLowerCase() === clean(given.text))
  if (type === 'arrange_order') return given.order.join() === answer.order.join()
  if (type === 'matching' || type === 'drag_drop') {
    const [right, mine] = type === 'matching' ? [answer.pairs, given.pairs] : [answer.placement, given.placement]
    return Object.keys(right).every((id) => right[id] === mine[id])
  }
  return type === 'true_false' ? given.value === answer.value : given.option === answer.option
}
