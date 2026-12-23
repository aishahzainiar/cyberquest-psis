import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { inPhase, KINDS, PHASES, surveyError, TIMES } from './lib/survey'
import { ask } from './lang'
import { ConsentText } from './SurveyConsent'
import SurveyForm from './SurveyForm'
import SurveyQuestionForm from './SurveyQuestionForm'
import SurveyResults from './SurveyResults'
import './ManageClasses.css'
import './Student.css'
import './Survey.css'

const VIEWS = { questions: '✏️ Questions', preview: '👁 Preview', results: '📊 Results' }

function StudyForm({ study, onSave }) {
  const [title, setTitle] = useState(study.title ?? '')
  const [consent, setConsent] = useState(study.consent ?? '')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    await onSave('survey_save_study', { p_title: title, p_consent: consent }, 'Saved.')
    setBusy(false)
  }

  return (
    <form className="class-form survey-edit" onSubmit={save}>
      <label>Title of the study
        <input value={title} maxLength={150} placeholder="Would you like to help our research?" onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label>What students read before they agree
        <textarea rows={7} value={consent} maxLength={4000} placeholder="Leave this empty to use the text below." onChange={(event) => setConsent(event.target.value)} />
      </label>
      {!consent.trim() && <ConsentText />}
      <p className="class-hint">Is approval needed for your research? Use the consent text that was approved.</p>
      <button className="class-btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
    </form>
  )
}

function Questions({ data, chapter, run }) {
  const [editing, setEditing] = useState(null) // a question id, or 'new'
  const { questions, chapters } = data
  const others = chapters.filter((item) => item.topic_number !== chapter && item.questions > 0)
  const save = (id) => async (values) => {
    const problem = await run('survey_save_question', { p_id: id, p_topic_number: chapter, p_data: values })
    if (!problem) setEditing(null)
    return problem
  }

  function move(index, by) {
    const ids = questions.map((question) => question.id)
    ids.splice(index + by, 0, ids.splice(index, 1)[0])
    run('survey_order', { p_topic_number: chapter, p_ids: ids })
  }
  function remove(question) {
    const text = question.answered ? 'Hide this question? Its answers are kept.' : 'Delete this question?'
    if (ask(text)) run('survey_remove_question', { p_id: question.id })
  }

  return (
    <>
      {questions.length === 0 && <p className="class-empty">There are no questions yet. Add the first one!</p>}
      <ol className="survey-list">
        {questions.map((question, i) => (editing === question.id
          ? <li key={question.id}><SurveyQuestionForm question={question} onSave={save(question.id)} onCancel={() => setEditing(null)} /></li>
          : (
            <li key={question.id} className={question.is_active ? 'survey-item' : 'survey-item hidden-question'}>
              <div>
                {question.section && <small translate="no">{question.section}</small>}
                <strong translate="no">{i + 1}. {question.question}</strong>
                {question.kind === 'choice' && <p translate="no">{question.options.map((text, k) => `${question.correct === k + 1 ? '✅ ' : ''}${text}`).join(' · ')}</p>}
                <p className="survey-tags"><span>{KINDS[question.kind]}</span><span>{TIMES[question.phase]}</span>{!question.is_active && <span>Hidden</span>}</p>
              </div>
              <div className="class-actions">
                <button type="button" className="class-btn" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="class-btn" aria-label={`Move question ${i + 1} down`} disabled={i === questions.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="class-btn" onClick={() => setEditing(question.id)}>Edit</button>
                {question.is_active
                  ? <button type="button" className="class-btn danger" onClick={() => remove(question)}>{question.answered ? 'Hide' : 'Delete'}</button>
                  : <button type="button" className="class-btn" onClick={() => run('survey_show_question', { p_id: question.id })}>Show Again</button>}
              </div>
            </li>
          )))}
      </ol>
      {editing === 'new'
        ? <SurveyQuestionForm key={questions.length} lastSection={questions.at(-1)?.section} onSave={save(null)} onCancel={() => setEditing(null)} />
        : (
          <div className="class-actions survey-add">
            <button type="button" className="class-btn primary" onClick={() => setEditing('new')}>+ Add Question</button>
            {others.length > 0 && (
              <select aria-label="Copy questions" value="" onChange={(event) => run('survey_copy', { p_from: Number(event.target.value), p_to: chapter }, 'Questions copied.')}>
                <option value="" disabled>Copy the questions of...</option>
                {others.map((item) => <option key={item.topic_number} value={item.topic_number}>Chapter {item.topic_number}</option>)}
              </select>
            )}
          </div>
        )}
    </>
  )
}

function Preview({ questions }) {
  const [phase, setPhase] = useState('pre')
  const [sent, setSent] = useState(false)
  const shown = questions.filter((question) => question.is_active && inPhase(question, phase))
  return (
    <>
      <div className="class-actions" role="group" aria-label="Survey">
        {Object.entries(PHASES).map(([id, name]) => <button type="button" key={id} className="class-btn" aria-pressed={phase === id} onClick={() => { setPhase(id); setSent(false) }}>{name}</button>)}
      </div>
      <section className="student-note">
        {sent && <p className="class-message success" role="status">This is only a preview. Nothing was saved.</p>}
        {shown.length === 0 ? <p>This survey has no questions.</p> : <SurveyForm key={phase} questions={shown} onSubmit={() => setSent(true)} />}
      </section>
    </>
  )
}

// The admin writes the research surveys here and sees the answers.
export default function ManageSurveys() {
  const [params] = useSearchParams()
  const [chapter, setChapter] = useState(Number(params.get('chapter')) || 1)
  const [view, setView] = useState('questions')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(null)

  const load = useCallback(async () => {
    const { data: found, error: loadError } = await supabase.rpc('survey_admin', { p_topic_number: chapter })
    return loadError ? { error: surveyError(loadError) } : { found: { ...found, chapter } }
  }, [chapter])
  const show = ({ found, error: problem }) => { if (problem) setError(problem); else setData(found) }

  useEffect(() => {
    let mounted = true
    load().then((result) => { if (mounted) show(result) })
    return () => { mounted = false }
  }, [load])

  // Changes something, and shows the new state. Returns the error text.
  async function run(name, values, done) {
    setMessage(null)
    const { error: runError } = await supabase.rpc(name, values)
    if (runError) {
      setMessage({ type: 'error', text: surveyError(runError) })
      return surveyError(runError)
    }
    show(await load())
    if (done) setMessage({ type: 'success', text: done })
    return ''
  }

  const now = data?.chapters.find((item) => item.topic_number === chapter) ?? data?.chapters[0]
  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">RESEARCH</span>
          <h1>Research Surveys 📋</h1>
          <p>Students answer the pre-survey before a chapter and the post-survey after its quiz.</p>
        </div>
      </header>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {!data && !error && <p>Loading the surveys...</p>}
      {data && (
        <>
          <details className="survey-study">
            <summary>Study and consent <small>{data.agreed} agreed · {data.declined} said no</small></summary>
            <StudyForm study={data.study} onSave={run} />
          </details>

          <div className="class-actions survey-tabs" role="group" aria-label="Chapter">
            {data.chapters.map((item) => (
              <button type="button" className="class-btn" key={item.topic_number} aria-pressed={item.topic_number === chapter} onClick={() => { setChapter(item.topic_number); setMessage(null) }}>
                {item.is_open ? '🟢 ' : '⚪ '}Chapter {item.topic_number}
              </button>
            ))}
          </div>

          {data.chapter !== chapter ? <p>Loading the surveys...</p> : (
            <div key={chapter}>
              <div className="survey-open">
                <div>
                  <h2>{now.title}</h2>
                  <p>{now.is_open ? 'Open: students see the surveys in their learning path.' : 'Closed: students do not see the surveys.'}</p>
                </div>
                <button type="button" className={`class-btn ${now.is_open ? 'danger' : 'primary'}`} onClick={() => run('survey_open', { p_topic_number: chapter, p_open: !now.is_open })}>{now.is_open ? 'Close the Survey' : 'Open the Survey'}</button>
              </div>
              {message && <div className={`class-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.text}</div>}
              <div className="class-actions survey-tabs" role="group" aria-label="View">
                {Object.entries(VIEWS).map(([id, name]) => <button type="button" className="class-btn" key={id} aria-pressed={view === id} onClick={() => setView(id)}>{name}</button>)}
              </div>
              {view === 'questions' && <Questions data={data} chapter={chapter} run={run} />}
              {view === 'preview' && <Preview questions={data.questions} />}
              {view === 'results' && <SurveyResults chapter={chapter} questions={data.questions} responses={data.responses} />}
            </div>
          )}
        </>
      )}
    </>
  )
}
