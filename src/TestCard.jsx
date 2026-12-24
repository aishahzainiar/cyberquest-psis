import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { fetchTests, lookOf, STATE_TEXT, stateOf } from './lib/tests'
import { TEST_ZONE } from './topicCards'
import { pictureUrl } from './noteArt'
import TopicArt from './TopicArt'
import './TopicSteps.css'
import './Tests.css'

// The Test Zone as a card next to the chapters, with all tests and their best results.
export default function TestCard() {
  const { profile } = useOutletContext()
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchTests().then((result) => { if (mounted) setLoaded(result) })
    return () => { mounted = false }
  }, [])

  const tests = loaded?.data ?? []
  const student = profile.role === 'student'
  return (
    <article className="topic-card">
      <TopicArt number={TEST_ZONE} />
      <div className="topic-info">
        <h3><Link to="/student/tests">Test Zone</Link></h3>
        {loaded?.error && <p className="student-status">{loaded.error}</p>}
        <ol className="topic-steps">
          {tests.map((test) => {
            const state = stateOf(test, tests, student)
            const shut = state === 'locked' || state === 'soon'
            const content = (
              <>
                <img className="test-icon" src={pictureUrl(shut ? '🔒' : lookOf(test).picture)} alt="" />
                <span className="step-text"><strong>{test.title}</strong><small>{state === 'locked' ? STATE_TEXT.locked : `${test.questions} questions`}</small></span>
                <span className="step-state">{shut ? '' : test.result ? `✓ ${test.result.percent}%` : state === 'now' ? 'Continue' : 'Open'}</span>
              </>
            )
            return <li key={test.id} className={shut ? 'locked' : test.result ? 'done' : ''}>{shut ? <div>{content}</div> : <Link to={`/student/tests/${test.id}`}>{content}</Link>}</li>
          })}
        </ol>
        <Link className="topic-btn" to="/student/tests">Open the Test Zone →</Link>
      </div>
    </article>
  )
}
