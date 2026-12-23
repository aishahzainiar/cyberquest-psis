import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { playSound } from './lib/sound'
import { describeAnswer, isAnswered } from './lib/quizAnswers'
import { percentOf } from './lib/quizAttempts'
import HeroSays from './HeroSays'
import HomeLink from './HomeLink'
import QuizQuestion from './QuizQuestion'
import RewardNotice from './RewardNotice'
import { NextSurvey, StepGate } from './TopicSteps'
import './App.css'
import './Student.css'
import { ask } from './lang'

// Answers are kept on this device until the quiz is submitted, so a page
// refresh does not lose them.
const storageKey = (attemptId) => `cyberquest-quiz-${attemptId}`

function loadAnswers(attemptId) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(attemptId))) ?? {}
  } catch {
    return {}
  }
}

function Results({ topic, attemptId, answers, result, onRetry }) {
  const { profile } = useOutletContext()
  const percent = percentOf(result)
  return (
    <>
      <section className="quiz-score" role="status">
        <span>{percent >= 80 ? '🏆' : percent >= 50 ? '⭐' : '💪'}</span>
        <div>
          <h2>You scored {result.score} out of {result.max_score} ({percent}%)</h2>
          <p>{percent >= 80 ? 'Excellent work, Cyber Hero!' : 'Review the answers below, then try again.'}</p>
        </div>
      </section>
      <HeroSays topicNumber={topic.topic_number}>
        {percent >= 80 ? undefined : percent >= 50 ? 'Good effort! Check your mistakes, then beat your score.' : 'Heroes never give up. Read the notes again, then try once more!'}
      </HeroSays>
      <RewardNotice studentId={profile.id} eventKey={`quiz:${profile.id}:${topic.id}:${attemptId}`} />
      <NextSurvey topicNumber={topic.topic_number} />
      <div className="student-complete">
        <button className="primary-btn" onClick={onRetry}>Try Again</button>
        <Link className="secondary-btn" to={`/student/topics/${topic.topic_number}`}>Review Notes</Link>
        <HomeLink className="secondary-btn" before="🏠" />
      </div>

      <h2 className="admin-section-title quiz-review-title">Your Answers</h2>
      {topic.quiz_questions.map((question, index) => {
        const marked = result.questions[question.id]
        if (!marked) return null
        return (
          <article className={`student-note quiz-review ${marked.is_correct ? 'correct' : 'wrong'}`} key={question.id}>
            <strong>{marked.is_correct ? '✅ Correct' : '❌ Incorrect'}</strong>
            {question.question_data.scenario && <p className="quiz-scenario">{question.question_data.scenario}</p>}
            <h3>{index + 1}. {question.question_text}</h3>
            <p>Your answer:</p>
            <ul>{describeAnswer(question, answers[question.id]).map((line) => <li key={line} translate="no">{line}</li>)}</ul>
            {!marked.is_correct && (
              <>
                <p>Correct answer:</p>
                <ul>{describeAnswer(question, marked.correct_answer).map((line) => <li key={line} translate="no">{line}</li>)}</ul>
              </>
            )}
            {marked.explanation && <p className="quiz-explanation">💡 {marked.explanation}</p>}
          </article>
        )
      })}
    </>
  )
}

function Quiz({ topicNumber }) {
  const [topic, setTopic] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [attemptId, setAttemptId] = useState(null)
  const [answers, setAnswers] = useState({})
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase
      .from('topics')
      .select('id, topic_number, title, quiz_questions(id, question_type, question_text, question_data)')
      .eq('topic_number', topicNumber)
      .eq('is_active', true)
      .eq('quiz_questions.is_active', true)
      .order('question_order', { referencedTable: 'quiz_questions' })
      .maybeSingle()
      .then(({ data, error: topicError }) => {
        if (!mounted) return
        if (topicError) setLoadError(`Could not load this quiz: ${topicError.message}`)
        else if (!data) setLoadError('This quiz was not found.')
        else setTopic(data)
      })
    return () => { mounted = false }
  }, [topicNumber])

  async function start() {
    setBusy(true)
    setError('')
    const { data, error: startError } = await supabase.rpc('start_quiz', { p_topic_id: topic.id })
    if (startError) {
      setError(startError.message)
    } else {
      setAnswers(loadAnswers(data))
      setIndex(0)
      setResult(null)
      setAttemptId(data)
      window.scrollTo(0, 0)
    }
    setBusy(false)
  }

  function saveAnswer(answer) {
    const next = { ...answers, [topic.quiz_questions[index].id]: answer }
    setAnswers(next)
    try {
      localStorage.setItem(storageKey(attemptId), JSON.stringify(next))
    } catch {
      // Storage is full or blocked. The answers still work until a refresh.
    }
  }

  async function submit() {
    const missing = topic.quiz_questions.filter((item) => !isAnswered(item, answers[item.id])).length
    const question = missing > 0
      ? `You have ${missing} unanswered question${missing === 1 ? '' : 's'}. Submit anyway?`
      : 'Submit your answers?'
    if (!ask(question)) return

    setBusy(true)
    setError('')
    const { data, error: submitError } = await supabase.rpc('submit_quiz', {
      p_attempt_id: attemptId,
      p_answers: answers,
    })
    if (submitError) {
      setError(submitError.message)
    } else {
      localStorage.removeItem(storageKey(attemptId))
      setResult(data)
      playSound(data.score >= data.max_score / 2 ? 'win' : 'open')
      window.scrollTo(0, 0)
    }
    setBusy(false)
  }

  if (loadError) return <div className="student-error" role="alert">{loadError}</div>
  if (!topic) return <p>Loading quiz...</p>

  const questions = topic.quiz_questions
  const question = questions[index]
  const answered = questions.filter((item) => isAnswered(item, answers[item.id])).length

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">CHAPTER {topic.topic_number} QUIZ</span>
          <h1>{topic.title}</h1>
        </div>
      </header>

      {error && <div className="student-error" role="alert">{error}</div>}

      {questions.length === 0 && <p>This quiz is coming soon.</p>}

      {questions.length > 0 && !attemptId && (
        <HeroSays topicNumber={topic.topic_number}>Show me what you have learned. You can do this!</HeroSays>
      )}

      {questions.length > 0 && !attemptId && (
        <section className="student-note">
          <h2>Ready for the challenge?</h2>
          <p>{questions.length} questions, 1 mark each. There is no time limit, and you can go back to change your answers before you submit.</p>
          <button className="primary-btn" disabled={busy} onClick={start}>{busy ? 'Starting...' : 'Start Quiz →'}</button>
        </section>
      )}

      {result && <Results topic={topic} attemptId={attemptId} answers={answers} result={result} onRetry={start} />}

      {attemptId && !result && (
        <>
          <section className="student-progress">
            <div className="progress-row">
              <span>Question {index + 1} of {questions.length}</span>
              <strong>{answered} answered</strong>
            </div>
            <div className="progress-track"><span style={{ width: `${(answered / questions.length) * 100}%` }}></span></div>
          </section>

          <section className="student-note quiz-question" key={question.id}>
            <QuizQuestion question={question} answer={answers[question.id]} onAnswer={saveAnswer} />
          </section>

          <div className="student-complete">
            <button className="secondary-btn" disabled={busy || index === 0} onClick={() => setIndex(index - 1)}>← Previous</button>
            {index < questions.length - 1
              ? <button className="primary-btn" disabled={busy} onClick={() => setIndex(index + 1)}>Next →</button>
              : <button className="primary-btn" disabled={busy} onClick={submit}>{busy ? 'Submitting...' : 'Submit Quiz'}</button>}
          </div>

          <nav className="quiz-jump" aria-label="Questions">
            {questions.map((item, position) => {
              const done = isAnswered(item, answers[item.id])
              return (
                <button
                  key={item.id}
                  className={done ? 'done' : ''}
                  aria-current={position === index ? 'step' : undefined}
                  aria-label={`Question ${position + 1}, ${done ? 'answered' : 'not answered'}`}
                  onClick={() => setIndex(position)}
                >
                  {position + 1}
                </button>
              )
            })}
          </nav>
        </>
      )}
    </>
  )
}

export default function TopicQuiz() {
  const { topicNumber } = useParams()
  return (
    <>
      <HomeLink className="student-back" before="← Back to" />
      {/^\d{1,4}$/.test(topicNumber)
        ? <StepGate key={topicNumber} topicNumber={topicNumber} kind="quiz"><Quiz topicNumber={topicNumber} /></StepGate>
        : <p>This quiz was not found.</p>}
    </>
  )
}
