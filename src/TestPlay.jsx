import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { fetchTests, isOnce, lookOf, startTest, STATE_TEXT, stateOf, submitTest } from './lib/tests'
import { describeAnswer, isAnswered } from './lib/quizAnswers'
import { playSound } from './lib/sound'
import { TEST_ZONE } from './topicCards'
import { ask } from './lang'
import { Bars } from './ReportCharts'
import HeroSays from './HeroSays'
import QuizQuestion from './QuizQuestion'
import RewardNotice from './RewardNotice'
import TestGrowth from './TestGrowth'
import './App.css'
import './Student.css'
import './Reports.css'
import './Tests.css'

// Answers are kept on this device until the test is submitted, so a page refresh does not lose them.
const storageKey = (attempt) => `cyberquest-test-${attempt}`
function loadAnswers(attempt) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(attempt))) ?? {}
  } catch {
    return {}
  }
}

function cheer(test, percent) {
  if (test.kind === 'pre') return 'Beep! Saved. Now you know where you start. Learn the chapters, then beat this score in the Post-Test!'
  if (percent >= 80) return undefined
  return percent >= 50 ? 'Good effort! Check your mistakes, then beat your score.' : 'Heroes never give up. Read the notes again, then try once more!'
}

function Result({ test, pre, result, play, onAgain, busy }) {
  const { profile } = useOutletContext()
  const { percent, score, max } = result
  const parts = Object.entries(result.parts ?? {})
  return (
    <>
      <section className="quiz-score" role="status">
        <span>{percent >= 80 ? '🏆' : percent >= 50 ? '⭐' : '💪'}</span>
        <div>
          <h2>You scored {score} out of {max} ({percent}%)</h2>
          <p>{isOnce(test) ? 'Your result is saved. The right answers stay secret, so the test is fair for everybody.' : 'Your best score is kept. You can try again as often as you like.'}</p>
        </div>
      </section>
      <HeroSays topicNumber={TEST_ZONE}>{cheer(test, percent)}</HeroSays>
      {play && profile.role === 'student' && <RewardNotice studentId={profile.id} eventKey={`test:${test.id}:${profile.id}:${play.attempt}`} />}
      {test.kind === 'post' && pre && <TestGrowth pre={pre} post={result} />}
      {test.kind !== 'post' && parts.length > 1 && (
        <Bars title="Your score in every chapter" rows={parts.map(([number, part]) => ({ name: `Chapter ${number}`, value: Math.round((part.score / part.max) * 100), detail: `${part.score} of ${part.max}` }))} />
      )}
      <div className="student-complete">
        {onAgain && <button className="primary-btn" disabled={busy} onClick={onAgain}>Try Again</button>}
        {test.topic && <Link className="secondary-btn" to={`/student/topics/${test.topic}`}>Review Notes</Link>}
        <Link className="secondary-btn" to="/student/tests">🏆 Test Zone</Link>
      </div>

      {play && result.questions && (
        <>
          <h2 className="admin-section-title quiz-review-title">Your Answers</h2>
          {play.questions.map((question, index) => {
            const marked = result.questions[question.id]
            if (!marked) return null
            return (
              <article className={`student-note quiz-review ${marked.is_correct ? 'correct' : 'wrong'}`} key={question.id}>
                <strong>{marked.is_correct ? '✅ Correct' : '❌ Incorrect'}</strong>
                <h3>{index + 1}. {question.question_text}</h3>
                <p>Your answer:</p>
                <ul>{describeAnswer(question, play.answers[question.id]).map((line) => <li key={line} translate="no">{line}</li>)}</ul>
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
      )}
    </>
  )
}

function Questions({ play, setPlay, onSubmit, busy }) {
  const { questions, answers, index } = play
  const question = questions[index]
  const answered = questions.filter((item) => isAnswered(item, answers[item.id])).length
  const go = (next) => setPlay({ ...play, index: next })

  function save(answer) {
    const next = { ...answers, [question.id]: answer }
    setPlay({ ...play, answers: next })
    try {
      localStorage.setItem(storageKey(play.attempt), JSON.stringify(next))
    } catch {
      // Storage is full or blocked. The answers still work until a refresh.
    }
  }

  return (
    <>
      <section className="student-progress">
        <div className="progress-row">
          <span>Question {index + 1} of {questions.length}</span>
          <strong>{answered} answered</strong>
        </div>
        <div className="progress-track"><span style={{ width: `${(answered / questions.length) * 100}%` }}></span></div>
      </section>

      <section className="student-note quiz-question" key={question.id}>
        <QuizQuestion question={question} answer={answers[question.id]} onAnswer={save} />
      </section>

      <div className="student-complete">
        <button className="secondary-btn" disabled={busy || index === 0} onClick={() => go(index - 1)}>← Previous</button>
        {index < questions.length - 1
          ? <button className="primary-btn" disabled={busy} onClick={() => go(index + 1)}>Next →</button>
          : <button className="primary-btn" disabled={busy} onClick={() => onSubmit(questions.length - answered)}>{busy ? 'Submitting...' : 'Submit Test'}</button>}
      </div>

      <nav className="quiz-jump" aria-label="Questions">
        {questions.map((item, position) => {
          const done = isAnswered(item, answers[item.id])
          return (
            <button
              key={item.id} className={done ? 'done' : ''} aria-current={position === index ? 'step' : undefined}
              aria-label={`Question ${position + 1}, ${done ? 'answered' : 'not answered'}`} onClick={() => go(position)}
            >
              {position + 1}
            </button>
          )
        })}
      </nav>
    </>
  )
}

function Rules({ test, state, student, busy, onStart }) {
  return (
    <section className="student-note">
      <h2>{state === 'now' ? 'Go on with your test' : 'Are you ready?'}</h2>
      <ul className="test-rules">
        <li>📝 {test.questions} questions. Every question has one right answer.</li>
        <li>⏳ There is no time limit. You can go back and change your answers before you submit.</li>
        {isOnce(test)
          ? <li>☝️ {student ? 'You can take this test only once, so finish it in one go.' : 'Students take this test only once. You can try it as often as you like.'}</li>
          : <li>🔁 You can try again. Your best score counts.</li>}
        {test.kind === 'pre' && <li>💜 Do not look for the answers. Wrong answers are fine here.</li>}
        <li>⭐ {test.kind === 'pre' ? 'You get 20 XP for finishing it.' : 'Every right answer gives 2 XP.'}</li>
      </ul>
      <button className="primary-btn" disabled={busy} onClick={onStart}>{busy ? 'Starting...' : state === 'now' ? 'Continue →' : 'Start Test →'}</button>
    </section>
  )
}

// One test: the rules, the questions and the result.
export default function TestPlay() {
  const { testId } = useParams()
  const { profile } = useOutletContext()
  const [loaded, setLoaded] = useState(null)
  const [play, setPlay] = useState(null) // { attempt, questions, answers, index }
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    fetchTests().then((next) => { if (mounted) setLoaded(next) })
    return () => { mounted = false }
  }, [])

  const back = <Link className="student-back" to="/student/tests">← Back to the Test Zone</Link>
  if (!loaded) return <>{back}<p>Loading the test...</p></>
  if (loaded.error) return <>{back}<div className="student-error" role="alert">{loaded.error}</div></>
  const tests = loaded.data
  const test = tests.find(({ id }) => id === testId)
  if (!test) return <>{back}<p>This test was not found.</p></>

  const student = profile.role === 'student'
  const state = stateOf(test, tests, student)

  async function start() {
    setBusy(true)
    setError('')
    const { data, error: failed } = await startTest(test.id)
    if (failed) {
      setError(failed)
    } else {
      setPlay({
        attempt: data.attempt, index: 0, answers: loadAnswers(data.attempt),
        questions: data.questions.map((question) => ({ ...question, question_type: 'mcq', question_data: { options: question.options } })),
      })
      setResult(null)
      window.scrollTo(0, 0)
    }
    setBusy(false)
  }

  async function submit(missing) {
    if (!ask(missing > 0 ? `You have ${missing} unanswered question${missing === 1 ? '' : 's'}. Submit anyway?` : 'Submit your answers?')) return
    setBusy(true)
    setError('')
    const { data, error: failed } = await submitTest(play.attempt, play.answers)
    if (failed) {
      setError(failed)
    } else {
      localStorage.removeItem(storageKey(play.attempt))
      setResult(data)
      playSound(data.percent >= 50 ? 'win' : 'open')
      window.scrollTo(0, 0)
    }
    setBusy(false)
  }

  const shown = result ?? (!play && state === 'closed' ? test.result : null)
  return (
    <>
      {back}
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">TEST ZONE</span>
          <h1>{test.title}</h1>
          <p>{lookOf(test).about}</p>
        </div>
      </header>
      {error && <div className="student-error" role="alert">{error}</div>}
      {shown && <Result test={test} pre={tests.find(({ kind }) => kind === 'pre')?.result} result={shown} play={result && play} busy={busy} onAgain={isOnce(test) && student ? null : start} />}
      {play && !result && <Questions play={play} setPlay={setPlay} busy={busy} onSubmit={submit} />}
      {!play && !shown && (state === 'locked' || state === 'soon'
        ? <section className="student-note"><h2>🔒 {STATE_TEXT[state]}</h2>{state === 'locked' && <Link className="primary-btn" to="/student/tests/pre">Go to the Pre-Test →</Link>}</section>
        : (
          <>
            {test.result && <p className="student-status">{isOnce(test) && student ? 'Your lecturer has opened this test for you once more. The new result will count.' : `Your best score is ${test.result.percent}%.`}</p>}
            <Rules test={test} state={state} student={student} busy={busy} onStart={start} />
          </>
        ))}
    </>
  )
}
