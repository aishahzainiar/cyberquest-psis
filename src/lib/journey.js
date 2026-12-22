import { supabase } from './supabase'
import { bestByTopic, percentOf } from './quizAttempts'

// Every topic is a journey: read the notes, finish the Cyber Mission, then take the quiz.
// A step opens when all the steps before it are done. Steps without content are left out.
// Lecturers and admins may open every step.
export async function fetchJourney({ id: studentId, role }) {
  const [topics, progress, missions, answers, attempts] = await Promise.all([
    supabase
      .from('topics')
      .select('id, topic_number, title, learning_notes(count), quiz_questions(id)')
      .eq('is_active', true)
      .eq('quiz_questions.is_active', true)
      .order('topic_number'),
    supabase.from('learning_progress').select('topic_id').eq('student_id', studentId).eq('notes_completed', true),
    supabase.from('missions').select('id, topic_id, title, mission_steps(id)').eq('is_active', true).order('title'),
    supabase.from('mission_answers').select('step_id').eq('student_id', studentId),
    supabase.from('quiz_attempts').select('topic_id, status, score, max_score').eq('student_id', studentId),
  ])
  const error = [topics, progress, missions, answers, attempts].find((result) => result.error)?.error
  if (error) return { error }

  const read = new Set(progress.data.map((row) => row.topic_id))
  const solved = new Set(answers.data.map((row) => row.step_id))
  const best = bestByTopic(attempts.data)

  return {
    topics: topics.data.map((topic) => {
      const steps = [
        ...notesStep(topic, read.has(topic.id)),
        ...missionSteps(missions.data.filter((mission) => mission.topic_id === topic.id), solved),
        ...quizStep(topic, best[topic.id], attempts.data),
      ]
      let open = true
      for (const step of steps) {
        step.open = open || role !== 'student'
        open &&= step.done
      }
      return { ...topic, steps, next: steps.find((step) => !step.done) }
    }),
  }
}

function notesStep(topic, done) {
  const count = topic.learning_notes[0]?.count ?? 0
  if (count === 0) return []
  return [{
    kind: 'notes',
    icon: '📖',
    name: 'Notes',
    detail: `${count} note${count === 1 ? '' : 's'}`,
    path: `/student/topics/${topic.topic_number}`,
    action: 'Start Learning →',
    done,
  }]
}

function missionSteps(missions, solved) {
  return missions.filter((mission) => mission.mission_steps.length > 0).map((mission) => {
    const total = mission.mission_steps.length
    const made = mission.mission_steps.filter((step) => solved.has(step.id)).length
    return {
      kind: 'mission',
      id: mission.id,
      icon: '🚀',
      name: 'Cyber Mission',
      detail: made > 0 && made < total ? `${mission.title} · ${made} of ${total}` : mission.title,
      path: `/student/missions/${mission.id}`,
      action: made > 0 ? 'Continue Mission →' : 'Start Mission →',
      done: made === total,
    }
  })
}

function quizStep(topic, best, attempts) {
  const count = topic.quiz_questions.length
  if (count === 0) return []
  const started = attempts.some((attempt) => attempt.topic_id === topic.id && attempt.status === 'in_progress')
  return [{
    kind: 'quiz',
    icon: '🧠',
    name: 'Quiz Arena',
    detail: best ? `Best score: ${percentOf(best)}%` : `${count} questions`,
    path: `/student/quiz/${topic.topic_number}`,
    action: started ? 'Continue Quiz →' : 'Start Quiz →',
    done: Boolean(best),
  }]
}
