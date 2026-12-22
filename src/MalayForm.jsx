import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { contentTexts } from './lib/contentTexts'
import { addContent, keyOf, wordOf } from './lang'

const translateError = (error) => (['42883', 'PGRST202'].includes(error.code)
  ? 'The Malay content is not in the database yet. Run the Malay SQL file first.'
  : error.message)

// The Malay of every text of one item. Admins read, correct and add it here.
export default function MalayForm({ kind, row, onCancel, onSaved }) {
  // Two texts that differ only in spaces or emoji have one Malay.
  const [texts] = useState(() => [...new Map(contentTexts(kind, row).map((text) => [keyOf(text), text]))])
  const [saved, setSaved] = useState(null)
  const [changes, setChanges] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase.rpc('translate', { p_texts: texts.map(([key]) => key) }).then(({ data, error: loadError }) => {
      if (!mounted) return
      if (loadError) setError(translateError(loadError))
      else setSaved(data)
    })
    return () => { mounted = false }
  }, [texts])

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { error: saveError } = await supabase.rpc('save_translations', { p_texts: changes })
    setBusy(false)
    if (saveError) {
      setError(translateError(saveError))
      return
    }
    addContent(changes)
    onSaved()
  }

  const valueOf = (key) => changes[key] ?? saved[key] ?? ''
  const missing = saved ? texts.filter(([key]) => !valueOf(key).trim() && !wordOf(key)).length : 0

  return (
    <form className="class-form content-form malay-form" onSubmit={save}>
      {error && <div className="class-message error" role="alert">{error}</div>}
      {!saved && !error && <p>Loading...</p>}
      {saved && (
        <>
          <p>{missing === 0 ? '✅ Every text has Malay.' : `⚠️ ${missing} of ${texts.length} texts have no Malay yet. Students see them in English.`}</p>
          {texts.map(([key, text]) => (
            <label key={key}>
              <span translate="no">{text}</span>
              <textarea
                lang="ms" rows={Math.min(8, Math.ceil(text.length / 70) + text.split('\n').length - 1)} value={valueOf(key)}
                placeholder={wordOf(key) ? `Already in the website: ${wordOf(key)}` : 'Write the Malay text'}
                onChange={(event) => setChanges({ ...changes, [key]: event.target.value })}
              />
            </label>
          ))}
        </>
      )}
      <div className="class-actions">
        <button type="submit" className="class-btn primary" disabled={busy || Object.keys(changes).length === 0}>{busy ? 'Saving...' : 'Save Malay'}</button>
        <button type="button" className="class-btn" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
