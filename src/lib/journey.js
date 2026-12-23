import { supabase } from './supabase'
import { bySubtopic, subtopicOf, subtopicPath } from '../syllabus'
import { bestByTopic, percentOf } from './quizAttempts'

// Every chapter is a journey: read its subtopics, solve the case study (a mission in the database), then take the quiz.
// The notes are always open. The case study and the quiz open when all the steps before them are
// done. Steps without content are left out.
// Lecturers and admins may open every step.
export async function fetchJourney({ id: studentId, role }) {
  const [topics, progress, parts, missions, answers, attempts] = await Promise.all([
    supabase
      .from('topics')
      .select('id, topic_number, title, learning_notes(subtopic), quiz_questions(id)')
      .eq('is_active', true)
      .eq('quiz_questions.is_active', true)
      .order('topic_number'),
    supabase.from('learning_progress').select('topic_id').eq('student_id', studentId).eq('notes_completed', true),
    supabase.from('subtopic_progress').select('topic_id, subtopic').eq('student_id', studentId),
    supabase.from('missions').select('id, topic_id, title, mission_steps(id)').eq('is_active', true).order('title'),
    supabase.from('mission_answers').select('step_id').eq('student_id', studentId),
    supabase.from('quiz_attempts').select('topic_id, status, score, max_score').eq('student_id', studentId),
  ])
  const error = [topics, progress, parts, missions, answers, attempts].find((result) => result.error)?.error
  if (error) return { error: syllabusError(error) }

  const read = new Set(progress.data.map((row) => row.topic_id))
  const solved = new Set(answers.data.map((row) => row.step_id))
  const best = bestByTopic(attempts.data)

  return {
    topics: topics.data.map((topic) => {
      const steps = [
        ...notesSteps(topic, read.has(topic.id), parts.data.filter((row) => row.topic_id === topic.id)),
        ...missionSteps(topic, missions.data.filter((mission) => mission.topic_id === topic.id), solved),
        ...quizStep(topic, best[topic.id], attempts.data),
      ]
      let open = true
      for (const step of steps) {
        step.open = open || step.kind === 'notes' || role !== 'student'
        open &&= step.done
      }
      return { ...topic, steps, next: steps.find((step) => !step.done) }
    }),
  }
}

// Something is missing in the database: supabase/syllabus.sql has not been run yet.
export const syllabusError = (error) => (['PGRST205', 'PGRST202', '42P01', '42703'].includes(error.code)
  ? { ...error, message: 'The syllabus is not in the database yet. Run the syllabus SQL file in Supabase first.' }
  : error)

// One step for each subtopic that has notes.
function notesSteps(topic, allDone, finished) {
  const codes = topic.learning_notes.map((note) => note.subtopic)
  return [...new Set(codes)].map((subtopic) => ({ subtopic })).sort(bySubtopic).map(({ subtopic }) => {
    const count = codes.filter((code) => code === subtopic).length
    return {
      kind: 'notes',
      id: subtopic,
      icon: '📖',
      name: `${subtopic} ${subtopicOf(subtopic).name}`,
      detail: `${count} note${count === 1 ? '' : 's'}`,
      path: subtopicPath(subtopic),
      action: `Start ${subtopic} →`,
      done: allDone || finished.some((row) => row.subtopic === subtopic),
    }
  })
}

function missionSteps(topic, missions, solved) {
  const ready = missions.filter((mission) => mission.mission_steps.length > 0)
  return ready.map((mission) => {
    const total = mission.mission_steps.length
    const made = mission.mission_steps.filter((step) => solved.has(step.id)).length
    return {
      kind: 'mission',
      id: mission.id,
      icon: '📂',
      name: 'Case Study',
      detail: made > 0 && made < total ? `${mission.title} · ${made} of ${total}` : mission.title,
      path: ready.length === 1 ? `/student/topics/${topic.topic_number}/mission` : `/student/missions/${mission.id}`,
      action: made > 0 ? 'Continue Case Study →' : 'Start Case Study →',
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
    name: 'Chapter Quiz',
    detail: best ? `Best score: ${percentOf(best)}%` : `${count} questions`,
    path: `/student/quiz/${topic.topic_number}`,
    action: started ? 'Continue Quiz →' : 'Start Quiz →',
    done: Boolean(best),
  }]
}
