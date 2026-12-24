import { useState } from 'react'
import { supabase } from './lib/supabase'
import { surveyError } from './lib/survey'
import './Survey.css'

// What a student reads before every survey. text: the words of the admin, or empty for these.
export function ConsentText({ text }) {
  if (text) return <p className="survey-consent" translate="no">{text}</p>
  return (
    <ul className="survey-consent">
      <li>This study looks at how students learn cybersecurity with CYBERQUEST.</li>
      <li>There is a short survey before and after each chapter. It is not a test, and it does not change your marks or XP.</li>
      <li>The administrator sees your answers with a participant code and your class, not with your name.</li>
      <li>Your lecturer sees only the results of the whole class, and only after 5 students have answered.</li>
      <li>You choose freely if your answers are used. If you say no, you still answer the surveys to complete a chapter, but we do not save your answers.</li>
      <li>You can stop at any time in My Profile. Your answers are then deleted.</li>
    </ul>
  )
}

// Before every survey. The choice is made once: a "no" deletes all the answers, so it is changed in My Profile only.
// agreed: the choice that the student made before, or null.
export default function SurveyConsent({ title, consent, agreed, onChoice }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function choose(agree) {
    setBusy(true)
    setError('')
    const { error: saveError } = await supabase.rpc('join_survey', { p_agree: agree })
    setBusy(false)
    if (saveError) setError(surveyError(saveError))
    else onChoice(agree)
  }

  return (
    <section className="student-note">
      <h2 translate={title ? 'no' : undefined}>{title || (agreed === null ? 'Would you like to help our research?' : 'Before you start')}</h2>
      <ConsentText text={consent} />
      {error && <div className="student-error" role="alert">{error}</div>}
      <div className="student-complete">
        {agreed === null ? (
          <>
            <button type="button" className="primary-btn" disabled={busy} onClick={() => choose(true)}>Yes, I agree to take part</button>
            <button type="button" className="secondary-btn" disabled={busy} onClick={() => choose(false)}>No, do not save my answers</button>
          </>
        ) : <button type="button" className="primary-btn" onClick={() => onChoice(agreed)}>Start the Survey →</button>}
      </div>
      {agreed !== null && <p className="class-hint survey-note">{agreed ? 'You agreed to take part. You can change this in My Profile.' : 'You chose not to save your answers. You can change this in My Profile.'}</p>}
    </section>
  )
}
