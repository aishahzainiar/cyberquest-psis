import { supabase } from './supabase'
import { bySubtopic, subtopicOf, subtopicPath } from '../syllabus'
import { bestByTopic, percentOf } from './quizAttempts'
import { fetchSurveys, PHASES } from './survey'
import { fetchCurrentClass } from './myClass'

// Every chapter is a journey: read its subtopics, solve the case study (a mission in the database), then take the quiz.
// The notes are always open. The case study and the quiz open when all the steps before them are
// done. Steps without content are left out.
// A research survey comes before the notes and after the quiz. When the admin has opened it, a chapter is not
// completed without it, and the notes wait for the first one. A survey that is not open yet is optional.
// Lecturers and admins may open every step.
// The database shows a student only the steps of the class that is open now: classItem. Without one: noClass.
export async function fetchJourney({ id: studentId, role }) {
  const { item: classItem, error: classError } = role === 'student' ? await fetchCurrentClass() : {}
  if (classError) return { error: { message: classError } }
  if (role === 'student' && !classItem) return { noClass: true }
  const [topics, progress, parts, missions, answers, attempts, surveys] = await Promise.all([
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
    fetchSurveys(role),
  ])
  const error = [topics, progress, parts, missions, answers, attempts].find((result) => result.error)?.error
  if (error) return { error: syllabusError(error) }

  const read = new Set(progress.data.map((row) => row.topic_id))
  const solved = new Set(answers.data.map((row) => row.step_id))
  const best = bestByTopic(attempts.data)

  return {
    classItem,
    topics: topics.data.map((topic) => {
      const lessons = [
        ...notesSteps(topic, read.has(topic.id), parts.data.filter((row) => row.topic_id === topic.id)),
        ...missionSteps(topic, missions.data.filter((mission) => mission.topic_id === topic.id), solved),
        ...quizStep(topic, best[topic.id], attempts.data),
      ]
      const survey = (phase) => surveyStep(topic, phase, surveys, role)
      const steps = lessons.length > 0 ? [survey('pre'), ...lessons, survey('post')] : []
      const waiting = steps.length > 0 && !steps[0].done && !steps[0].optional
      let open = true
      for (const step of steps) {
        step.open = open || step.done || step.optional || (step.kind === 'notes' && !waiting) || role !== 'student'
        open &&= step.done || step.optional
      }
      return { ...topic, steps, next: steps.find((step) => !step.done && !step.optional) }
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

function surveyStep({ topic_number: number }, phase, surveys, role) {
  const survey = surveys.find((item) => item.topic_number === number && item.phase === phase)
  return {
    kind: 'survey',
    id: phase,
    icon: '📋',
    name: PHASES[phase],
    detail: survey ? `${survey.questions} question${survey.questions === 1 ? '' : 's'}` : role === 'student' ? 'Not open yet' : 'For students',
    path: `/student/survey/${number}/${phase}`,
    action: `Start ${PHASES[phase]} →`,
    done: Boolean(survey?.done),
    optional: !survey,
  }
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
