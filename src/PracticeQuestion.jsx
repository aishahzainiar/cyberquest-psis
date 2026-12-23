import { useState } from 'react'
import { readAnswer, STYLES } from './lib/practice'
import { playSound } from './lib/sound'
import { subtopicOf } from './syllabus'
import PracticeBoard from './PracticeBoards'

const CHEERS = ['Great job!', 'Excellent!', 'You got it!', 'Super!', 'Well done!']

// One question. Students try until they are right. onSend(answer) returns { data } or { error }.
// onDone gets whether the first try was right, and the result of the last answer.
export default function PracticeQuestion({ question, number = 0, isLast, onSend, onDone, onSkip }) {
  const [answer, setAnswer] = useState(null)
  const [result, setResult] = useState(null)
  const [tries, setTries] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const { name, icon, help } = STYLES[question.style]
  const solved = result?.is_correct

  function change(next) {
    setAnswer(next)
    setResult(null)
    setError('')
  }

  async function check() {
    setSending(true)
    const { data, error: sendError } = await onSend(answer)
    setSending(false)
    if (sendError) {
      setError(`Could not check your answer: ${sendError.message}`)
      return
    }
    setTries(tries + 1)
    setResult(data)
    playSound(data.is_correct ? 'right' : 'wrong')
  }

  function advice() {
    const right = result.right.filter(Boolean).length
    if (question.style === 'pick') {
      const wrong = result.right.length - right
      const missing = question.count - right
      return [wrong > 0 && `${wrong} of your cards ${wrong === 1 ? 'is' : 'are'} wrong.`, missing > 0 && `${missing} more to find.`].filter(Boolean).join(' ')
    }
    return result.right.length > 1 ? `${right} of ${result.right.length} are right. Change the red ones.` : 'Think again and try another answer.'
  }

  return (
    <section className="practice-question">
      <span className="practice-style">{icon} {name}</span>
      {question.subtopic && <span className="practice-subtopic">{question.subtopic} {subtopicOf(question.subtopic).name}</span>}
      <h2>{question.question}</h2>
      <p className="practice-help">{help}</p>

      <PracticeBoard question={question} answer={answer} onChange={change} marks={result?.right} disabled={solved || sending} />

      <div className="game-actions">
        <div role="status" className="practice-status">
          {solved && (
            <div className="game-feedback right"><p><strong>✅ {CHEERS[number % CHEERS.length]}</strong> {result.why}</p></div>
          )}
          {result && !solved && (
            <div className="game-feedback wrong">
              <div>
                <p><strong>❌ Not yet.</strong> {advice()}</p>
                {result.answer && (
                  <details className="practice-reveal">
                    <summary>Show the answer</summary>
                    <ul>{readAnswer(question, result.answer).map((text) => <li key={text} translate="no">{text}</li>)}</ul>
                  </details>
                )}
              </div>
            </div>
          )}
        </div>
        {error && <div className="student-error" role="alert">{error}</div>}
        {!solved && onSkip && <button type="button" className="secondary-btn" disabled={sending} onClick={onSkip}>Skip for Now</button>}
        {solved
          ? <button type="button" className="primary-btn" onClick={() => onDone(tries === 1, result)}>{isLast ? 'Finish 🏁' : 'Next →'}</button>
          : <button type="button" className="primary-btn" disabled={!answer || sending || Boolean(result)} onClick={check}>{sending ? 'Checking...' : 'Check Answer'}</button>}
      </div>
    </section>
  )
}
