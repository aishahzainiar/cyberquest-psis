// The best finished attempt for each topic: { topicId: attempt }.
export function bestByTopic(attempts) {
  const best = {}
  for (const attempt of attempts) {
    if (attempt.status !== 'graded') continue
    const current = best[attempt.topic_id]
    if (!current || percentOf(attempt) > percentOf(current)) best[attempt.topic_id] = attempt
  }
  return best
}

export function percentOf({ score, max_score }) {
  return Number(max_score) > 0 ? Math.round((Number(score) / Number(max_score)) * 100) : 0
}
