import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { fetchTests, lookOf, STATE_TEXT, stateOf } from './lib/tests'
import { TEST_ZONE } from './topicCards'
import { pictureUrl } from './noteArt'
import HeroSays from './HeroSays'
import HomeLink from './HomeLink'
import TestGrowth from './TestGrowth'
import './App.css'
import './Student.css'
import './Tests.css'

const ACTIONS = { now: 'Continue →', closed: 'See my result →', again: 'Try again →', new: 'Start →' }

function TestTile({ test, state }) {
  const { picture, color, about } = lookOf(test)
  const shut = state === 'locked' || state === 'soon'
  const content = (
    <>
      <span className="test-picture"><img src={pictureUrl(shut ? '🔒' : picture)} alt="" /></span>
      <strong>{test.title}</strong>
      <span className="test-about">{about}</span>
      <small>{test.questions} questions · {STATE_TEXT[state]}</small>
      {test.result && <span className="test-best"><i style={{ width: `${test.result.percent}%` }} /><b>{test.result.percent}%</b></span>}
      {!shut && <span className="test-go">{ACTIONS[state]}</span>}
    </>
  )
  const name = `test-tile ${color} is-${state} for-${test.kind}`
  return shut ? <div className={name}>{content}</div> : <Link className={name} to={`/student/tests/${test.id}`}>{content}</Link>
}

// All tests, from the pre-test to the post-test.
export default function TestHub() {
  const { profile } = useOutletContext()
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchTests().then((result) => { if (mounted) setLoaded(result) })
    return () => { mounted = false }
  }, [])

  const tests = loaded?.data ?? []
  const student = profile.role === 'student'
  const done = tests.filter(({ result }) => result).length
  const [pre, post] = ['pre', 'post'].map((kind) => tests.find((test) => test.kind === kind)?.result)
  return (
    <>
      <HomeLink className="student-back" before="← Back to" />
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">LEARNING HUB</span>
          <h1>Test Zone 🏆</h1>
          <p>Start with the Pre-Test, take a test after every chapter, and finish with the Post-Test.</p>
        </div>
      </header>

      {!loaded && <p>Loading the tests...</p>}
      {loaded?.error && <div className="student-error" role="alert">{loaded.error}</div>}
      {loaded?.data && (
        <>
          <HeroSays topicNumber={TEST_ZONE}>
            {post ? 'All sensors green! Look at how much you have grown.' : pre ? 'Good start! Now learn a chapter, then come back for its test.' : 'Beep! Take the Pre-Test first. Do not worry about mistakes: it only shows where you start.'}
          </HeroSays>
          <section className="student-progress">
            <div className="progress-row"><span>Tests taken</span><strong>{done} of {tests.length}</strong></div>
            <div className="progress-track"><span style={{ width: `${tests.length ? (done / tests.length) * 100 : 0}%` }}></span></div>
          </section>
          <div className="test-grid">
            {tests.map((test) => <TestTile key={test.id} test={test} state={stateOf(test, tests, student)} />)}
          </div>
          {pre && post && <TestGrowth pre={pre} post={post} />}
          {!student && <p className="class-hint">You can open everything and try it as often as you like. Students take the Pre-Test and the Post-Test once.</p>}
        </>
      )}
    </>
  )
}
