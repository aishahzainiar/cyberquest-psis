import { useState } from 'react'
import { PICTURES, pictureUrl } from './noteArt'
import { blankLike, hasEmptyText, newId } from './lib/content'

const words = (name) => {
  const text = name.replace(/[_-]/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
const isList = Array.isArray
const isObject = (value) => value !== null && typeof value === 'object' && !isList(value)
// Files and computers are kept by name or address, so their names can be changed too.
const hasFreeNames = (value) => Object.keys(value).some((key) => !/^[a-zA-Z_]+$/.test(key))

export function PicturePicker({ label, value, onChange }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="picture-picker">
      <button type="button" className="class-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {pictureUrl(value ?? '') && <img src={pictureUrl(value)} alt="" />}{label}: {open ? 'Close' : 'Change'}
      </button>
      {open && (
        <div className="picture-list">
          {PICTURES.map((picture) => (
            <button type="button" key={picture} aria-label={picture} onClick={() => { onChange(picture); setOpen(false) }}>
              <img src={pictureUrl(picture)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function TextField({ label, value, onChange, long, ...props }) {
  // The size is chosen once, so the box does not change while someone types in it.
  const [big] = useState(long ?? (value.length > 60 || value.includes('\n')))
  const Box = big ? 'textarea' : 'input'
  return (
    <label className="value-field">
      <span>{label}</span>
      <Box {...(big ? { rows: Math.min(14, Math.max(3, value.split('\n').length + 1)) } : {})} value={value} onChange={(event) => onChange(event.target.value)} {...props} />
    </label>
  )
}

const preview = (value) => {
  if (!isObject(value) && !isList(value)) return String(value ?? '')
  return Object.values(value).filter((item) => typeof item !== 'object' && item !== '').join(' · ').slice(0, 90) || 'Empty'
}

// One item of a list. Its fields are made only when it is open, because some labs have long lists.
function Entry({ title, startOpen, onRemove, children }) {
  const [open, setOpen] = useState(startOpen)
  return (
    <div className="value-entry">
      <div className="value-entry-top">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '▾' : '▸'} {title}</button>
        <button type="button" className="class-btn danger" aria-label={`Remove ${title}`} onClick={onRemove}>Remove</button>
      </div>
      {open && <div className="value-entry-body">{children}</div>}
    </div>
  )
}

function ListEditor({ name, value, onChange, ...rest }) {
  const flat = value.every((item) => !isObject(item) && !isList(item))
  const replace = (index, item) => onChange(value.map((old, i) => (i === index ? item : old)))
  const remove = (index) => onChange(value.filter((_, i) => i !== index))

  function add() {
    const last = value.at(-1)
    const item = last === undefined ? '' : blankLike(last, name)
    if (isObject(item) && 'id' in item) item.id = newId(value.map((other) => String(other.id)))
    onChange([...value, rest.picks?.[name] ? rest.picks[name].find((pick) => !value.includes(pick)) ?? last : item])
  }

  return (
    <fieldset className="value-list">
      <legend>{words(name)} <small>({value.length})</small></legend>
      {value.map((item, index) => (flat
        ? (
          <div className="value-line" key={index}>
            <ValueEditor {...rest} name={name} label={`${words(name)} ${index + 1}`} value={item} onChange={(next) => replace(index, next)} />
            <button type="button" className="class-btn danger" aria-label={`Remove ${words(name)} ${index + 1}`} onClick={() => remove(index)}>✕</button>
          </div>
        )
        : (
          <Entry key={index} title={`${index + 1}. ${preview(item)}`} startOpen={value.length <= 6 || hasEmptyText(item)} onRemove={() => remove(index)}>
            <ValueEditor {...rest} name={name} value={item} onChange={(next) => replace(index, next)} />
          </Entry>
        )))}
      <button type="button" className="class-btn" onClick={add}>+ Add to {words(name)}</button>
    </fieldset>
  )
}

function NamedEditor({ name, value, onChange, ...rest }) {
  const entries = Object.entries(value)

  function rename(old, next) {
    if (!next || next === old || next in value) return
    onChange(Object.fromEntries(entries.map(([key, item]) => [key === old ? next : key, item])))
  }

  function add() {
    const last = entries.at(-1)
    let key = `${last[0]}-new`
    while (key in value) key += '-new'
    onChange({ ...value, [key]: blankLike(last[1]) })
  }

  return (
    <fieldset className="value-list">
      <legend>{words(name)} <small>({entries.length})</small></legend>
      {entries.map(([key, item]) => (
        <Entry key={key} title={key} startOpen={false} onRemove={() => onChange(Object.fromEntries(entries.filter(([other]) => other !== key)))}>
          <label className="value-field"><span>Name</span><input defaultValue={key} onBlur={(event) => rename(key, event.target.value.trim())} /></label>
          <ValueEditor {...rest} name="content" value={item} onChange={(next) => onChange({ ...value, [key]: next })} />
        </Entry>
      ))}
      {entries.length > 0 && <button type="button" className="class-btn" onClick={add}>+ Add to {words(name)}</button>}
    </fieldset>
  )
}

// Edits any data that the games and labs use: texts, numbers, lists and groups inside each other.
//   picks: { field: [choices] } for fields with fixed choices
//   hideIds: ids are made here and are of no use to the editor
// The type of a lab's workspace is not shown, because its data fits only that type.
export default function ValueEditor({ name, label = words(name), value, onChange, ...rest }) {
  if (isList(value)) return <ListEditor name={name} value={value} onChange={onChange} {...rest} />
  if (isObject(value)) {
    if (hasFreeNames(value)) return <NamedEditor name={name} value={value} onChange={onChange} {...rest} />
    return Object.entries(value).filter(([key]) => key !== 'workspace' && !(rest.hideIds && key === 'id')).map(([key, item]) => (
      <ValueEditor key={key} {...rest} name={key} value={item} onChange={(next) => onChange({ ...value, [key]: next })} />
    ))
  }
  if (name === 'picture') return <PicturePicker label={label} value={value} onChange={onChange} />
  if (rest.picks?.[name]) {
    const picks = rest.picks[name]
    return (
      <label className="value-field">
        <span>{label}</span>
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {!picks.includes(value) && <option value={value}>{value || 'Choose...'}</option>}
          {picks.map((pick) => <option key={pick}>{pick}</option>)}
        </select>
      </label>
    )
  }
  if (typeof value === 'boolean') {
    return <label className="value-check"><input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} /> {label}</label>
  }
  if (typeof value === 'number') {
    return (
      <label className="value-field">
        <span>{label}</span>
        <input type="number" step="any" required value={Number.isNaN(value) ? '' : value} onChange={(event) => onChange(event.target.valueAsNumber)} />
      </label>
    )
  }
  return <TextField label={label} value={value ?? ''} onChange={onChange} />
}
