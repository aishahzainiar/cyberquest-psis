import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

// Lets a lecturer tick Chapter Quiz questions and copy them into a game.
export default function QuestionBank({ used, onAdd }) {
  const [bank, setBank] = useState(null)
  const [error, setError] = useState('')
  const [topic, setTopic] = useState(1)
  const [ticked, setTicked] = useState([])

  useEffect(() => {
    let mounted = true
    supabase.rpc('class_question_bank').then(({ data, error: loadError }) => {
      if (!mounted) return
      if (loadError) setError(loadError.message)
      else setBank(data)
    })
    return () => { mounted = false }
  }, [])

  if (error) return <div className="class-message error" role="alert">Could not load the question bank: {error}</div>
  if (!bank) return <p className="class-empty">Loading the question bank...</p>
  if (bank.length === 0) return <p className="class-empty">The question bank is empty.</p>

  const topics = [...new Map(bank.map((item) => [item.topic, item.topic_title]))]
  const visible = bank.filter((item) => item.topic === topic && !used.includes(item.text))
  const allTicked = visible.length > 0 && visible.every((item) => ticked.includes(item))

  return (
    <section className="maker-bank" aria-label="Question bank">
      <div className="class-toolbar">
        <select aria-label="Chapter" value={topic} onChange={(e) => setTopic(Number(e.target.value))}>
          {topics.map(([number, name]) => <option key={number} value={number}>Chapter {number}: {name}</option>)}
        </select>
        <button type="button" className="class-btn" disabled={visible.length === 0} onClick={() => setTicked(allTicked
          ? ticked.filter((item) => !visible.includes(item))
          : [...new Set([...ticked, ...visible])])}>
          {allTicked ? 'Clear this chapter' : 'Choose all in this chapter'}
        </button>
      </div>
      <ul>
        {visible.map((item) => (
          <li key={item.text}>
            <label>
              <input type="checkbox" checked={ticked.includes(item)} onChange={() => setTicked(ticked.includes(item) ? ticked.filter((other) => other !== item) : [...ticked, item])} />
              <span>{item.text}<small>Answer: {item.options[item.answer]}</small></span>
            </label>
          </li>
        ))}
        {visible.length === 0 && <li>All questions of this chapter are already in your game.</li>}
      </ul>
      <button type="button" className="class-btn primary" disabled={ticked.length === 0} onClick={() => onAdd(ticked)}>
        Add {ticked.length} question{ticked.length === 1 ? '' : 's'}
      </button>
    </section>
  )
}
