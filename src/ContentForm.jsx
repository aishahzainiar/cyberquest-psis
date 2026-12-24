import { useEffect, useId, useState } from 'react'
import { supabase } from './lib/supabase'
import { contentError, fetchItems, KINDS, MODES, TYPE_NAMES } from './lib/content'
import { addTo, FORMS } from './lib/contentForms'
import { STYLES } from './lib/practice'
import { rulesOf, tidyAnswer } from './lib/gameRules'
import { ALL_SUBTOPICS, chapterOf, CHAPTERS } from './syllabus'
import { PEOPLE } from './summitPeople'
import ValueEditor, { PicturePicker, TextField } from './ValueEditor'
import { ask } from './lang'

function Choose({ label, value, onChange, options }) {
  return (
    <label className="value-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {!options.some(([id]) => id === value) && <option value={value} disabled>Choose...</option>}
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  )
}

function NumberField({ label, value, onChange }) {
  return (
    <label className="value-field">
      <span>{label}</span>
      <input type="number" min="1" required value={Number.isNaN(value) ? '' : value} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </label>
  )
}

// Answers with one right one, and feedback for each when students see it.
function Options({ form, set, feedback }) {
  const name = useId()
  const change = (index, values) => set({ options: form.options.map((item, i) => (i === index ? { ...item, ...values } : item)) })
  return (
    <fieldset className="value-list">
      <legend>Answers <small>(mark the right one)</small></legend>
      {form.options.map((item, i) => (
        <div className={`option-line ${form.correct === item.id ? 'right' : ''}`} key={item.id}>
          <input type="radio" name={name} aria-label={`Answer ${i + 1} is right`} checked={form.correct === item.id} onChange={() => set({ correct: item.id })} />
          <div>
            <input aria-label={`Answer ${i + 1}`} placeholder={`Answer ${i + 1}`} value={item.text} onChange={(event) => change(i, { text: event.target.value })} />
            {feedback && <input aria-label={`Feedback for answer ${i + 1}`} placeholder="Feedback when a student chooses this" value={item.feedback} onChange={(event) => change(i, { feedback: event.target.value })} />}
          </div>
          <button type="button" className="class-btn danger" aria-label={`Remove answer ${i + 1}`} disabled={form.options.length <= 2} onClick={() => set({ options: form.options.filter((other) => other !== item) })}>✕</button>
        </div>
      ))}
      <button type="button" className="class-btn" disabled={form.options.length >= 6} onClick={() => set({ options: addTo(form.options) })}>+ Add Answer</button>
    </fieldset>
  )
}

// A list of { id, text }. move lets the editor put them in order. choices gives every item a right answer.
function Items({ legend, list, onChange, move, choices }) {
  const change = (index, values) => onChange(list.map((item, i) => (i === index ? { ...item, ...values } : item)))
  function up(index) {
    const next = [...list]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    onChange(next)
  }
  return (
    <fieldset className="value-list">
      <legend>{legend}</legend>
      {list.map((item, i) => (
        <div className="value-line" key={item.id}>
          <input aria-label={`${legend} ${i + 1}`} value={item.text} onChange={(event) => change(i, { text: event.target.value })} />
          {choices && (
            <select aria-label={`Right answer for item ${i + 1}`} value={item.group} onChange={(event) => change(i, { group: event.target.value })}>
              <option value="">Right answer...</option>
              {choices.map((group) => <option key={group.id} value={group.id}>{group.text || group.id}</option>)}
            </select>
          )}
          {move && <button type="button" className="class-btn" aria-label={`Move item ${i + 1} up`} disabled={i === 0} onClick={() => up(i)}>↑</button>}
          <button type="button" className="class-btn danger" aria-label={`Remove ${legend} ${i + 1}`} disabled={list.length <= 2} onClick={() => onChange(list.filter((other) => other !== item))}>✕</button>
        </div>
      ))}
      <button type="button" className="class-btn" onClick={() => onChange(addTo(list))}>+ Add</button>
    </fieldset>
  )
}

const LINES = {
  match: ['pairs', 'Pairs', 'One pair on each line: Firewall = Filters network traffic'],
  sort: ['boxes', 'Boxes and cards', 'One card on each line, after its box: Data = Customer records'],
  order: ['steps', 'Steps in the right order', 'One step on each line. Students see them mixed.'],
  search: ['clues', 'Clues and words', 'One word on each line, after its clue: A weakness = FLAW. Use 3 to 10 letters.'],
}

function PracticeFields({ form, set }) {
  const { style } = form
  const lines = LINES[style]
  return (
    <>
      <div className="value-row">
        <Choose label="Level" value={form.level} onChange={(level) => set({ level })} options={MODES.map((mode) => [mode.id, mode.name])} />
        <Choose label="Style" value={style} onChange={(next) => set({ style: next })} options={Object.entries(STYLES).map(([id, item]) => [id, item.name])} />
      </div>
      <TextField label={style === 'scramble' ? 'Clue' : 'Question'} long value={form.question} onChange={(question) => set({ question })} />
      {style === 'choice' && <Options form={form} set={set} />}
      {style === 'truefalse' && <Choose label="Right answer" value={String(form.value)} onChange={(value) => set({ value: value === 'true' })} options={[['true', 'True'], ['false', 'False']]} />}
      {lines && (
        <>
          <TextField label={lines[1]} long value={form[lines[0]]} onChange={(text) => set({ [lines[0]]: text })} />
          <p className="value-help">{lines[2]}</p>
        </>
      )}
      {style === 'blanks' && (
        <>
          <TextField label="Sentences" long value={form.text} onChange={(text) => set({ text })} />
          <p className="value-help">Put every missing word in square brackets: A [firewall] filters traffic.</p>
          <TextField label="Extra wrong words (one on each line)" long value={form.extra} onChange={(extra) => set({ extra })} />
        </>
      )}
      {style === 'scramble' && <TextField label="Word" long={false} value={form.word} onChange={(word) => set({ word })} />}
      {style === 'pick' && (
        <>
          <TextField label="Right cards (one on each line)" long value={form.right} onChange={(right) => set({ right })} />
          <TextField label="Wrong cards (one on each line)" long value={form.wrong} onChange={(wrong) => set({ wrong })} />
        </>
      )}
      <TextField label="Explanation after the right answer" long value={form.why} onChange={(why) => set({ why })} />
    </>
  )
}

const Accepted = ({ form, set }) => (
  <>
    <ValueEditor name="accepted answers" value={form.accepted} onChange={(accepted) => set({ accepted })} />
    <p className="value-help">Capital letters and extra spaces do not matter.</p>
  </>
)

function QuestionFields({ form, set }) {
  const type = form.question_type
  const [items, groups] = type === 'matching' ? ['Items', 'Matches'] : ['Items to sort', 'Groups']
  return (
    <>
      <Choose label="Type" value={type} onChange={(question_type) => set({ question_type })} options={Object.entries(TYPE_NAMES)} />
      {type === 'scenario_mcq' && <TextField label="Story" long value={form.scenario} onChange={(scenario) => set({ scenario })} />}
      <TextField label="Question" long value={form.question_text} onChange={(question_text) => set({ question_text })} />
      {(type === 'mcq' || type === 'scenario_mcq') && <Options form={form} set={set} />}
      {type === 'true_false' && <Choose label="Right answer" value={String(form.value)} onChange={(value) => set({ value: value === 'true' })} options={[['true', 'True'], ['false', 'False']]} />}
      {type === 'fill_blank' && <Accepted form={form} set={set} />}
      {type === 'arrange_order' && <Items legend="Items in the right order" list={form.order} onChange={(order) => set({ order })} move />}
      {(type === 'matching' || type === 'drag_drop') && (
        <>
          <Items legend={groups} list={form.groups} onChange={(next) => set({ groups: next })} />
          <Items legend={items} list={form.items} onChange={(next) => set({ items: next })} choices={form.groups} />
        </>
      )}
      <TextField label="Explanation after the quiz" long value={form.explanation} onChange={(explanation) => set({ explanation })} />
      <div className="value-row">
        <NumberField label="Marks" value={form.marks} onChange={(marks) => set({ marks })} />
        <Choose label="Bloom level" value={form.bloom_level} onChange={(bloom_level) => set({ bloom_level })} options={[['C1', 'C1 Remember'], ['C2', 'C2 Understand']]} />
      </div>
    </>
  )
}

function LevelAnswer({ gameId, form, set }) {
  const { type, parts, labels, notes, help } = rulesOf(gameId)
  const answer = tidyAnswer(gameId, form.level_data, form.answer)
  const all = parts(form.level_data)
  const write = (values) => set({ answer: { [type]: values } })
  return (
    <fieldset className="value-list">
      <legend>Right answer</legend>
      {help && <p className="value-help">{help}</p>}
      {type === 'choice' && <Choose label="Answer" value={answer.choice} onChange={write} options={all.map((part) => [part.id, part.text || '(empty)'])} />}
      {type === 'map' && all.map((part, i) => (
        <Choose key={part.id} label={part.text || `Item ${i + 1}`} value={answer.map[part.id] ?? ''} onChange={(label) => write({ ...answer.map, [part.id]: label })} options={labels(form.level_data, part).map((label) => [label.id, label.text || '(empty)'])} />
      ))}
      {type === 'set' && all.map((part, i) => {
        const on = part.id in answer.set
        const without = Object.fromEntries(Object.entries(answer.set).filter(([id]) => id !== part.id))
        return (
          <div key={`${part.id}-${i}`}>
            <label className="value-check"><input type="checkbox" checked={on} onChange={() => write(on ? without : { ...answer.set, [part.id]: '' })} /> {part.text || '(empty)'}</label>
            {on && notes && <input aria-label={`Note for ${part.text}`} placeholder="Why? Students see this after the right answer." value={answer.set[part.id]} onChange={(event) => write({ ...answer.set, [part.id]: event.target.value })} />}
          </div>
        )
      })}
    </fieldset>
  )
}

function TaskFields({ form, set }) {
  const change = (index, values) => set({ state: form.state.map((item, i) => (i === index ? { ...item, ...values } : item)) })
  return (
    <>
      <TextField label="Title" value={form.title} long={false} onChange={(title) => set({ title })} />
      <TextField label="Instruction" long value={form.instruction} onChange={(instruction) => set({ instruction })} />
      <TextField label="Hint" long value={form.hint} onChange={(hint) => set({ hint })} />
      <Choose label="How students answer" value={form.typed ? 'typed' : 'work'} onChange={(how) => set({ typed: how === 'typed' })} options={[['typed', 'They type an answer'], ['work', 'They do it in the workspace']]} />
      {form.typed && <Accepted form={form} set={set} />}
      {!form.typed && (
        <fieldset className="value-list">
          <legend>What the workspace must show</legend>
          <p className="value-help">Look at a similar activity for the right names. Then use View to test it.</p>
          {form.state.map((item, i) => (
            <div className="value-line" key={i}>
              <input aria-label={`Name ${i + 1}`} placeholder="Name" value={item.key} onChange={(event) => change(i, { key: event.target.value })} />
              <input aria-label={`Value ${i + 1}`} placeholder="Value" value={item.value} onChange={(event) => change(i, { value: event.target.value })} />
              <button type="button" className="class-btn danger" aria-label={`Remove ${item.key}`} onClick={() => set({ state: form.state.filter((_, k) => k !== i) })}>✕</button>
            </div>
          ))}
          <button type="button" className="class-btn" onClick={() => set({ state: [...form.state, { key: '', value: '' }] })}>+ Add</button>
        </fieldset>
      )}
      <TextField label="Explanation after the right answer" long value={form.why} onChange={(why) => set({ why })} />
    </>
  )
}

function LabFields({ kind, form, set }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <TextField label="Title" long={false} value={form.title} onChange={(title) => set({ title })} />
      <TextField label="Short text on the card" long={false} value={form.tagline} onChange={(tagline) => set({ tagline })} />
      <TextField label="Story" long value={form.story} onChange={(story) => set({ story })} />
      <PicturePicker label="Picture" value={form.picture} onChange={(picture) => set({ picture })} />
      <div className="value-row">
        {kind === 'sim' && <Choose label="Mode" value={form.mode} onChange={(mode) => set({ mode })} options={MODES.map((mode) => [mode.id, mode.name])} />}
        {kind === 'lab' && <Choose label="Level" value={form.level} onChange={(level) => set({ level })} options={['Easy', 'Medium', 'Hard'].map((level) => [level, level])} />}
        {kind === 'lab' && <Choose label="Colour" value={form.color} onChange={(color) => set({ color })} options={['purple', 'pink', 'cyan', 'mint', 'yellow'].map((color) => [color, color])} />}
        {kind === 'lab' && <Choose label="Subtopic" value={form.subtopic ?? ''} onChange={(subtopic) => set({ subtopic })} options={ALL_SUBTOPICS.map(({ code, name }) => [code, `${code} ${name}`])} />}
        <NumberField label="Minutes" value={form.minutes} onChange={(minutes) => set({ minutes })} />
        <NumberField label="XP" value={form.xp_reward} onChange={(xp_reward) => set({ xp_reward })} />
      </div>
      <button type="button" className="class-btn" aria-expanded={open} onClick={() => setOpen(!open)}>⚙️ {open ? 'Hide' : 'Edit'} the workspace data (advanced)</button>
      {open && (
        <div className="value-world">
          <p className="value-help">These are the pretend files, computers and packets. The answers of the activities depend on them, so test the lab with View after a change.</p>
          <ValueEditor name="workspace" value={form.world} onChange={(world) => set({ world })} />
        </div>
      )}
    </>
  )
}

// The subtopics of the chapter that the item is in.
function SubtopicField({ form, set, rows }) {
  const known = form.subtopic || rows.find((item) => item.subtopic)?.subtopic
  const list = ALL_SUBTOPICS.filter((item) => !known || item.chapter === chapterOf(known))
  return <Choose label="Subtopic" value={form.subtopic} onChange={(subtopic) => set({ subtopic })} options={[['', 'Automatic'], ...list.map(({ code, name }) => [code, `${code} ${name}`])]} />
}

function PopFields({ form, set, topicId }) {
  const [notes, setNotes] = useState([])
  useEffect(() => {
    let mounted = true
    fetchItems('note', { parent: topicId }).then(({ items }) => { if (mounted) setNotes(items ?? []) })
    return () => { mounted = false }
  }, [topicId])
  return (
    <>
      <Choose label="Show it after" value={String(form.after_note)} onChange={(after_note) => set({ after_note })} options={notes.map((note) => [String(note.note_order), note.title])} />
      <TextField label="Question" long value={form.question} onChange={(question) => set({ question })} />
      <Options form={form} set={set} feedback />
    </>
  )
}

function SummitFields({ form, set }) {
  const people = Object.entries(PEOPLE).filter(([id]) => id !== 'hacker')
  return (
    <>
      <PicturePicker label="Picture" value={form.picture} onChange={(picture) => set({ picture })} />
      <TextField label="Message" long value={form.message} onChange={(message) => set({ message })} />
      <fieldset className="value-list value-ticks">
        <legend>Who stands on the island? <small>(tick 3)</small></legend>
        {people.map(([id, { name }]) => (
          <label className="value-check" key={id}>
            <input type="checkbox" checked={form.options.includes(id)} onChange={() => set({ options: form.options.includes(id) ? form.options.filter((other) => other !== id) : [...form.options, id] })} /> {name}
          </label>
        ))}
      </fieldset>
      <Choose label="Right person" value={form.correct_person} onChange={(correct_person) => set({ correct_person })} options={form.options.map((id) => [id, PEOPLE[id].name])} />
      <Explain form={form} set={set} />
    </>
  )
}

const Explain = ({ form, set }) => (
  <>
    <TextField label="Explanation after the right answer" long value={form.why} onChange={(why) => set({ why })} />
    <TextField label="Hint after a wrong answer" long value={form.careful} onChange={(careful) => set({ careful })} />
  </>
)

function Fields({ kind, form, set, parent }) {
  switch (kind) {
    case 'topic':
      return (
        <>
          <TextField label="Title" long={false} value={form.title} onChange={(title) => set({ title })} />
          <TextField label="Description (optional)" long value={form.description} onChange={(description) => set({ description })} />
        </>
      )
    case 'note':
      return (
        <>
          <TextField label="Title" long={false} value={form.title} onChange={(title) => set({ title })} />
          <TextField label="Content" long value={form.content} onChange={(content) => set({ content })} />
          <p className="value-help">Leave an empty line between blocks. A block with a heading on its first line becomes a card that students open. So does each line like <code>• Word: meaning</code>. A single line stays as normal text.</p>
        </>
      )
    case 'pop': return <PopFields form={form} set={set} topicId={parent} />
    case 'mission':
      return (
        <>
          <TextField label="Title" long={false} value={form.title} onChange={(title) => set({ title })} />
          <TextField label="Story" long value={form.description} onChange={(description) => set({ description })} />
          <NumberField label="XP" value={form.xp_reward} onChange={(xp_reward) => set({ xp_reward })} />
        </>
      )
    case 'step':
      return (
        <>
          <TextField label="Situation" long value={form.situation} onChange={(situation) => set({ situation })} />
          <TextField label="Question" long value={form.question} onChange={(question) => set({ question })} />
          <Options form={form} set={set} feedback />
        </>
      )
    case 'question': return <QuestionFields form={form} set={set} />
    case 'test_question':
      return (
        <>
          <TextField label="Question" long value={form.question_text} onChange={(question_text) => set({ question_text })} />
          <Options form={form} set={set} />
          <TextField label="Explanation after the test" long value={form.why} onChange={(why) => set({ why })} />
          <Choose label="Chapter" value={String(form.topic_number)} onChange={(topic_number) => set({ topic_number })} options={CHAPTERS.map(({ number, title }) => [String(number), `Chapter ${number} · ${title}`])} />
        </>
      )
    case 'practice': return <PracticeFields form={form} set={set} />
    case 'level':
      return (
        <>
          <Choose label="Difficulty" value={String(form.difficulty)} onChange={(difficulty) => set({ difficulty })} options={[['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']]} />
          <ValueEditor name="level" value={form.level_data} onChange={(level_data) => set({ level_data })} hideIds picks={rulesOf(parent).picks} />
          <LevelAnswer gameId={parent} form={form} set={set} />
          <Explain form={form} set={set} />
        </>
      )
    case 'summit': return <SummitFields form={form} set={set} />
    case 'lab':
    case 'sim': return <LabFields kind={kind} form={form} set={set} />
    default: return <TaskFields form={form} set={set} />
  }
}

// Adds an item (row is empty) or changes it. rows are the other items of the list.
export default function ContentForm({ kind, row, rows = [], parent, onSaved, onCancel }) {
  const context = { rows, parent }
  const [form, setForm] = useState(() => FORMS[kind].toForm(row, context))
  const [changed, setChanged] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!changed) return
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  // Uses the newest form, because one action may change two fields.
  function set(values) {
    setChanged(true)
    setError('')
    setForm((old) => ({ ...old, ...values }))
  }

  async function save(event) {
    event.preventDefault()
    let values
    try {
      values = FORMS[kind].toSave(form, context)
    } catch (problem) {
      setError(problem.message)
      return
    }
    // New topics and missions are still empty, so students do not see them yet.
    if (!row && KINDS[kind].hide) values.is_active = !KINDS[kind].children
    setSaving(true)
    const { data, error: saveError } = await supabase.rpc('content_save', {
      p_kind: kind, p_id: row?._id ?? null, p_parent: parent ?? null, p_values: values,
    })
    setSaving(false)
    if (saveError) setError(contentError(saveError))
    else onSaved(data)
  }

  return (
    <form className="class-form content-form" onSubmit={save}>
      <h2>{row ? 'Edit' : 'Add'} {KINDS[kind].name}</h2>
      {['note', 'question', 'practice'].includes(kind) && <SubtopicField form={form} set={set} rows={rows} />}
      <Fields kind={kind} form={form} set={set} parent={parent} />
      {error && <div className="class-message error" role="alert">{error}</div>}
      <div className="class-actions">
        <button className="class-btn primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button type="button" className="class-btn" disabled={saving} onClick={() => { if (!changed || ask('Close without saving your changes?')) onCancel() }}>Cancel</button>
      </div>
    </form>
  )
}
