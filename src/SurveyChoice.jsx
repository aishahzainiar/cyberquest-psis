import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { surveyError } from './lib/survey'
import { ask } from './lang'

// In My Profile: a student can stop taking part in the research, or start again.
export default function SurveyChoice() {
  const [agreed, setAgreed] = useState(null) // null: no choice was made yet
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase.rpc('my_surveys').then(({ data }) => { if (mounted) setAgreed(data?.agreed ?? null) })
    return () => { mounted = false }
  }, [])

  async function change() {
    if (agreed && !ask('Stop taking part? All your survey answers will be deleted. Your chapters stay completed.')) return
    setBusy(true)
    setError('')
    const { error: saveError } = await supabase.rpc('join_survey', { p_agree: !agreed })
    setBusy(false)
    if (saveError) setError(surveyError(saveError))
    else setAgreed(!agreed)
  }

  if (agreed === null) return null
  return (
    <section className="class-form profile-form">
      <h2>Research Survey</h2>
      <p role="status">{agreed ? 'You take part in the research. Thank you!' : 'You do not take part in the research. Your survey answers are not saved.'}</p>
      {error && <div className="class-message error" role="alert">{error}</div>}
      <button type="button" className="class-btn" disabled={busy} onClick={change}>{agreed ? 'Stop Taking Part' : 'Take Part'}</button>
    </section>
  )
}
