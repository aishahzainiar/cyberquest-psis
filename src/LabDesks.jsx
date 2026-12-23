import { useRef, useState } from 'react'
import { pictureUrl } from './noteArt'
import { riskColor, startOf } from './lib/labDesks'
import './LabDesks.css'

// More practice areas for the labs. Each one shows the data in world, and tells the page what the
// student has done with onState, as { "name:id": "value" }.

// The state of a workspace, and a function that changes some of it.
function useWork(world, onState) {
  const [work, setWork] = useState(() => startOf(world))
  return [work, (values) => {
    const next = { ...work, ...values }
    setWork(next)
    onState(next)
  }]
}

const Picture = ({ of }) => (pictureUrl(of ?? '') ? <img src={pictureUrl(of)} alt="" /> : null)

// Rules, role cards and scales that the student needs for the work.
function Guide({ pages }) {
  if (!pages?.length) return null
  return (
    <details className="desk-guide" open>
      <summary>📖 Read this first</summary>
      <dl>{pages.map(({ title, text }) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
    </details>
  )
}

function Choice({ label, options, value, onChange }) {
  return (
    <div className="desk-choice" role="group" aria-label={label}>
      {options.map((option) => (
        <button type="button" key={option.id} aria-pressed={value === option.id} onClick={() => onChange(option.id)}>{option.name}</button>
      ))}
    </div>
  )
}

// Who may use what. world: { rows, columns, start: { row: [columns] } }
export function AccessTable({ world, onState }) {
  const [work, change] = useWork(world, onState)
  return (
    <div className="bench desk">
      <Guide pages={world.guide} />
      <ul className="desk-list">
        {world.rows.map((row) => (
          <li key={row.id}>
            <div className="desk-who"><Picture of={row.picture} /><div><strong>{row.name}</strong><small>{row.note}</small></div></div>
            <div className="desk-switches" role="group" aria-label={row.name}>
              {world.columns.map((column) => {
                const key = `cell:${row.id}:${column.id}`
                const on = work[key] === 'yes'
                return (
                  <button type="button" key={column.id} aria-pressed={on} onClick={() => change({ [key]: on ? 'no' : 'yes' })}>
                    <span aria-hidden="true">{on ? '✓' : '✕'}</span> <span>{column.name}</span>
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Cards that belong in a zone: choose a card and then a zone, or drag it. world: { zones, items }
export function SortBoard({ world, onState }) {
  const [work, change] = useWork(world, onState)
  const [chosen, setChosen] = useState(null)
  const [over, setOver] = useState(null)
  const dropped = useRef(null)
  const zoneOf = (item) => work[`place:${item.id}`]

  function put(zone, id = chosen) {
    change({ [`place:${id}`]: zone })
    setChosen(null)
    setOver(null)
  }

  const card = (item) => (
    <button
      type="button" key={item.id} className="desk-card" aria-pressed={chosen === item.id} draggable
      onClick={() => setChosen(chosen === item.id ? null : item.id)}
      onDragStart={(event) => { event.dataTransfer.setData('text/plain', item.id); dropped.current = null; setChosen(item.id) }}
      // The card moves only now: a browser loses the drag when its card disappears before the end.
      onDragEnd={() => {
        if (dropped.current) put(dropped.current, item.id)
        else { setChosen(null); setOver(null) }
      }}
    >
      <Picture of={item.picture} />
      <span><strong>{item.name}</strong>{item.text && <small>{item.text}</small>}</span>
    </button>
  )
  const waiting = world.items.filter((item) => !zoneOf(item))

  return (
    <div className="bench desk">
      <Guide pages={world.guide} />
      <p className="desk-tip" role="status">{chosen ? 'Now choose where it belongs.' : 'Choose a card, then choose where it belongs. You can also drag it.'}</p>
      {waiting.length > 0 && <div className="desk-tray">{waiting.map(card)}</div>}
      <div className={`desk-zones ${chosen ? 'ready' : ''}`}>
        {world.zones.map((zone) => (
          <section
            key={zone.id} className={over === zone.id ? 'over' : ''} aria-label={zone.name}
            onDragOver={(event) => { event.preventDefault(); setOver(zone.id) }}
            onDrop={(event) => { event.preventDefault(); dropped.current = zone.id }}
          >
            <button type="button" className="desk-zone" aria-disabled={!chosen} onClick={() => { if (chosen) put(zone.id) }}>
              <Picture of={zone.picture} /><span><strong>{zone.name}</strong>{zone.note && <small>{zone.note}</small>}</span>
            </button>
            {world.items.filter((item) => zoneOf(item) === zone.id).map(card)}
          </section>
        ))}
      </div>
      {chosen && (
        <div className="desk-pick" role="group" aria-label="Now choose where it belongs.">
          <strong>{world.items.find((item) => item.id === chosen)?.name} →</strong>
          {world.zones.map((zone) => <button type="button" key={zone.id} onClick={() => put(zone.id)}>{zone.name}</button>)}
        </div>
      )}
    </div>
  )
}

// Messages to read and decide about. world: { actions, mails: [{ from, address, subject, body, link, file }] }
export function MailDesk({ world, onState }) {
  const [work, change] = useWork(world, onState)
  const [openId, setOpenId] = useState(world.mails[0]?.id)
  const [checked, setChecked] = useState([])
  const mail = world.mails.find((item) => item.id === openId)
  const answerOf = (item) => world.actions.find((action) => action.id === work[`mail:${item.id}`])

  return (
    <div className="bench desk">
      <Guide pages={world.guide} />
      <div className="desk-mail">
        <ul>
          {world.mails.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={item.id === openId} onClick={() => setOpenId(item.id)}>
                <strong>{item.from}</strong><span>{item.subject}</span>
                {answerOf(item) && <em>{answerOf(item).name}</em>}
              </button>
            </li>
          ))}
        </ul>
        {mail && (
          <article key={mail.id}>
            <h3>{mail.subject}</h3>
            <p className="desk-from"><strong>{mail.from}</strong> <span translate="no">&lt;{mail.address}&gt;</span></p>
            <p className="desk-body">{mail.body}</p>
            {mail.link && (
              <p className="desk-link">
                <u translate="no">{mail.link.text}</u>
                <button type="button" onClick={() => setChecked([...checked, mail.id])}>🔍 Check Link</button>
                {checked.includes(mail.id) && <code role="status">Really opens: <b translate="no">{mail.link.address}</b></code>}
              </p>
            )}
            {mail.file && <p className="desk-link">📎 <b translate="no">{mail.file}</b></p>}
            <Choice label="Your decision" options={world.actions} value={work[`mail:${mail.id}`]} onChange={(id) => change({ [`mail:${mail.id}`]: id })} />
          </article>
        )}
      </div>
    </div>
  )
}

// The settings of a device, with attacks that show at once if the settings stop them.
// world: { groups: [{ items: [{ options, value }] }], tests: [{ name, needs: { setting: option } }] }
export function SettingsPanel({ world, onState }) {
  const [work, change] = useWork(world, onState)
  return (
    <div className="bench desk">
      <Guide pages={world.guide} />
      <div className="desk-groups">
        {world.groups.map((group) => (
          <section key={group.id}>
            <h3><Picture of={group.picture} />{group.name}</h3>
            {group.items.map((item) => (
              <div className="desk-setting" key={item.id}>
                <span>{item.name}</span>
                <Choice label={item.name} options={item.options} value={work[`set:${item.id}`]} onChange={(id) => change({ [`set:${item.id}`]: id })} />
              </div>
            ))}
          </section>
        ))}
      </div>
      <h3>What happens now?</h3>
      <ul className="fw-flows" aria-live="polite">
        {world.tests.map((test) => {
          const safe = Object.entries(test.needs).every(([id, value]) => work[`set:${id}`] === value)
          return <li key={test.id}><span>{test.name}</span><b className={safe ? 'allow' : 'deny'}>{safe ? '✓ Stopped' : '⚠ It works'}</b></li>
        })}
      </ul>
    </div>
  )
}

// Steps to put in the right order. world: { stages, sets: [{ name, items }] }
export function StepSorter({ world, onState }) {
  const [work, change] = useWork(world, onState)
  const [setId, setSetId] = useState(world.sets[0].id)
  const current = world.sets.find((item) => item.id === setId)
  const order = work[`order:${setId}`].split(',')

  function swap(index) {
    const next = [...order]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    change({ [`order:${setId}`]: next.join(',') })
  }

  return (
    <div className="bench desk">
      <Guide pages={world.guide} />
      <Choice label="Case" options={world.sets} value={setId} onChange={setSetId} />
      <ol className="desk-steps">
        {order.map((id, index) => {
          const item = current.items.find((step) => step.id === id)
          return (
            <li key={id}>
              <b>{index + 1}. {world.stages[index].name}</b>
              <div>
                <Picture of={item.picture} /><span>{item.name}</span>
                <button type="button" disabled={index === 0} aria-label={`Move step ${index + 1} up`} onClick={() => swap(index)}>↑</button>
                <button type="button" disabled={index === order.length - 1} aria-label={`Move step ${index + 1} down`} onClick={() => swap(index + 1)}>↓</button>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const FIVE = [1, 2, 3, 4, 5]

// A risk register: likelihood x impact = score. world: { risks, treatments }
export function RiskRegister({ world, onState }) {
  const [work, change] = useWork(world, onState)
  const number = (name, id) => Number(work[`${name}:${id}`])

  function rate(id, name, value) {
    const other = number(name === 'impact' ? 'likelihood' : 'impact', id)
    change({ [`${name}:${id}`]: value, [`score:${id}`]: value && other ? String(Number(value) * other) : '' })
  }

  return (
    <div className="bench desk">
      <Guide pages={world.guide} />
      <ul className="desk-list">
        {world.risks.map((risk) => {
          const score = Number(work[`score:${risk.id}`])
          return (
            <li key={risk.id}>
              <div className="desk-who">
                <Picture of={risk.picture} /><div><strong>{risk.name}</strong><small>{risk.text}</small></div>
                <b className={`desk-score ${riskColor(score)}`}><small>Score</small>{score || '?'}</b>
              </div>
              <div className="desk-rate">
                {[['likelihood', 'Likelihood'], ['impact', 'Impact']].map(([name, label]) => (
                  <label key={name}>{label}
                    <select value={work[`${name}:${risk.id}`]} onChange={(event) => rate(risk.id, name, event.target.value)}>
                      <option value="">Choose...</option>
                      {FIVE.map((n) => <option key={n}>{n}</option>)}
                    </select>
                  </label>
                ))}
                <label>Treatment
                  <select value={work[`treat:${risk.id}`]} onChange={(event) => change({ [`treat:${risk.id}`]: event.target.value })}>
                    <option value="">Choose...</option>
                    {world.treatments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
              </div>
            </li>
          )
        })}
      </ul>
      <h3>Risk map</h3>
      <div className="desk-map">
        <span className="desk-up">Impact ↑</span>
        <div>
          {FIVE.toReversed().flatMap((impact) => FIVE.map((likelihood) => (
            <span key={`${impact}${likelihood}`} className={riskColor(impact * likelihood)}>
              {world.risks.filter(({ id }) => number('impact', id) === impact && number('likelihood', id) === likelihood).map((risk) => <Picture key={risk.id} of={risk.picture} />)}
            </span>
          )))}
        </div>
        <span>Likelihood →</span>
      </div>
    </div>
  )
}
