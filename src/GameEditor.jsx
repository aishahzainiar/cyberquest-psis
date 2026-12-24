import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { pictureUrl } from './noteArt'
import { THEMES } from './classThemes'
import QuestionBank from './QuestionBank'
import './App.css'
import './ManageClasses.css'
import './ClassGames.css'

const MAX_QUESTIONS = 50
let lastKey = 0
// Every question on the screen has four option boxes and its own key.
const toForm = ({ text, options, answer }) => ({
  key: ++lastKey, text, answer, options: [0, 1, 2, 3].map((i) => options[i] ?? ''),
})
const newQuestion = () => toForm({ text: '', options: [], answer: 0 })

// Leaves out empty option boxes. Throws a message that says what is missing.
function toSave(question, index) {
  const options = question.options.map((text, i) => ({ text: text.trim(), right: i === question.answer })).filter((option) => option.text)
  const answer = options.findIndex((option) => option.right)
  if (!question.text.trim()) throw new Error(`Question ${index + 1} has no text.`)
  if (options.length < 2) throw new Error(`Question ${index + 1} needs at least 2 answers.`)
  if (answer < 0) throw new Error(`Question ${index + 1}: the answer that you marked as right is empty.`)
  return { text: question.text.trim(), options: options.map((option) => option.text), answer }
}

export default function GameEditor() {
  const { gameId } = useParams()
  return <Editor key={gameId ?? 'new'} gameId={gameId} />
}

function Editor({ gameId }) {
  const { profile } = useOutletContext()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [theme, setTheme] = useState('vault')
  const [questions, setQuestions] = useState(() => (gameId ? [] : [newQuestion()]))
  const [loading, setLoading] = useState(Boolean(gameId))
  const [missing, setMissing] = useState(false)
  const [changed, setChanged] = useState(false)
  const [newest, setNewest] = useState(null)
  const [bankOpen, setBankOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const from = useLocation().state?.from // the Content Manager, for an admin
  const home = from ?? `/${profile.role}/game-maker`

  useEffect(() => {
    if (!gameId) return
    let mounted = true
    supabase.from('class_games').select('title, theme, questions').eq('id', gameId).maybeSingle().then(({ data }) => {
      if (!mounted) return
      if (data) {
        setTitle(data.title)
        setTheme(data.theme)
        setQuestions(data.questions.map(toForm))
      }
      setMissing(!data)
      setLoading(false)
    })
    return () => { mounted = false }
  }, [gameId])

  // The browser asks before a tab with unsaved questions is closed.
  useEffect(() => {
    if (!changed) return
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  function change(action) {
    setChanged(true)
    setError('')
    action()
  }

  const setQuestion = (key, values) => change(() =>
    setQuestions(questions.map((question) => (question.key === key ? { ...question, ...values } : question))))

  function addQuestion() {
    const question = newQuestion()
    setNewest(question.key)
    change(() => setQuestions([...questions, question]))
  }

  function addFromBank(chosen) {
    // An untouched empty question makes room for the new ones.
    const written = questions.filter((question) => question.text.trim() || question.options.some((text) => text.trim()))
    const free = MAX_QUESTIONS - written.length
    change(() => setQuestions([...written, ...chosen.slice(0, free).map(toForm)]))
    if (chosen.length > free) setError(`A game has ${MAX_QUESTIONS} questions at most, so ${chosen.length - free} were left out.`)
    setBankOpen(false)
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    let values
    try {
      if (!title.trim()) throw new Error('Please give your game a name.')
      if (questions.length === 0) throw new Error('Please add at least one question.')
      values = { title: title.trim(), theme, questions: questions.map(toSave), updated_at: new Date().toISOString() }
    } catch (problem) {
      setError(problem.message)
      return
    }
    setSaving(true)
    const { error: saveError } = gameId
      ? await supabase.from('class_games').update(values).eq('id', gameId).select('id').single()
      : await supabase.from('class_games').insert(values)
    setSaving(false)
    if (saveError) setError(`Could not save the game: ${saveError.message}`)
    else navigate(home, { state: { notice: `"${values.title}" is saved. Now play it live or give it as homework.` } })
  }

  if (loading) return <p className="class-empty">Loading the game...</p>
  if (missing) return <p className="class-empty">This game was not found. <Link className="board-link" to={home}>Go back</Link></p>

  return (
    <form className="maker" onSubmit={save}>
      <header className="admin-header">
        <div>
          <Link className="maker-back" to={home}>← Back</Link>
          <h1>{gameId ? 'Edit Quiz' : 'Create a Quiz'}</h1>
        </div>
      </header>

      <label className="maker-label" htmlFor="game-title">1. Name of the game</label>
      <input id="game-title" className="maker-input" maxLength={80} placeholder="For example: Week 3 Revision" value={title} onChange={(e) => change(() => setTitle(e.target.value))} />

      <fieldset className="theme-picker">
        <legend className="maker-label">2. Choose a theme</legend>
        {THEMES.map((item) => (
          <label key={item.id}>
            <input type="radio" name="theme" checked={theme === item.id} onChange={() => change(() => setTheme(item.id))} />
            <span className={`room-${item.id}`}>
              <img src={pictureUrl(item.picture)} alt="" />
              <strong>{item.title}</strong>
              <em>{item.style}</em>
              <small>{item.about}</small>
            </span>
          </label>
        ))}
      </fieldset>

      <h2 className="maker-label">3. Questions ({questions.length} of {MAX_QUESTIONS} at most)</h2>
      <p className="class-hint maker-hint">Write 2 to 4 answers, and mark the right one with the circle.</p>

      {questions.map((question, index) => (
        <fieldset className="maker-question" key={question.key}>
          <legend>Question {index + 1}</legend>
          <textarea
            rows={2} maxLength={500} className="maker-input" aria-label={`Text of question ${index + 1}`} placeholder="Write your question"
            autoFocus={question.key === newest}
            value={question.text} onChange={(e) => setQuestion(question.key, { text: e.target.value })}
          />
          <div className="maker-options">
            {question.options.map((text, i) => (
              <div key={i} className={question.answer === i ? 'right' : ''}>
                <input
                  type="radio" name={`answer-${question.key}`} aria-label={`Answer ${'ABCD'[i]} of question ${index + 1} is right`}
                  checked={question.answer === i} onChange={() => setQuestion(question.key, { answer: i })}
                />
                <input
                  className="maker-input" maxLength={200} aria-label={`Answer ${'ABCD'[i]} of question ${index + 1}`}
                  placeholder={`Answer ${'ABCD'[i]}${i > 1 ? ' (optional)' : ''}`}
                  value={text} onChange={(e) => setQuestion(question.key, { options: question.options.map((old, k) => (k === i ? e.target.value : old)) })}
                />
              </div>
            ))}
          </div>
          <button type="button" className="class-btn danger" aria-label={`Remove question ${index + 1}`} onClick={() => change(() => setQuestions(questions.filter((other) => other !== question)))}>Remove</button>
        </fieldset>
      ))}

      <div className="class-actions maker-add">
        <button type="button" className="class-btn primary" disabled={questions.length >= MAX_QUESTIONS} onClick={addQuestion}>+ Add Question</button>
        <button type="button" className="class-btn" aria-expanded={bankOpen} disabled={questions.length >= MAX_QUESTIONS} onClick={() => setBankOpen(!bankOpen)}>📚 Add from Question Bank</button>
      </div>
      {bankOpen && <QuestionBank used={questions.map((question) => question.text)} onAdd={addFromBank} />}

      {error && <div className="class-message error" role="alert">{error}</div>}
      <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Game'}</button>
    </form>
  )
}
