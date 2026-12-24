import { useState } from 'react'
import ArenaStage from './ArenaStage'
import { pictureUrl } from './noteArt'

// The boards of the 3D games. They get the same props as the ones in GameBoards.jsx.

function Clue({ name, children }) {
  return <p className="game-clue"><strong>{name}</strong> {children}</p>
}

const COMETS = { style: 'blast' }
const HUNT = { style: 'hunt' }

// Look around, and shoot or mark the right things. value: [ids]
function AimBoard({ level, value, onChange, result, solved, disabled, options, name, act }) {
  const blast = options.style === 'blast'
  const toggle = (id) => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
  const textOf = (id) => level.items.find((item) => item.id === id).text

  return (
    <>
      <Clue name={name}>{level.mission}</Clue>
      <ArenaStage
        engine="aim" options={options} level={level} state={{ done: value, solved }} disabled={disabled} canTurn onTap={toggle}
        labels={level.items.map(({ id, text }) => ({ id, text, pressed: value.includes(id), className: value.includes(id) ? 'is-hit' : '', onClick: blast && value.includes(id) ? undefined : () => toggle(id) }))}
      >
        {({ locked, failed }) => !failed && (
          <button type="button" className="arena-fire" disabled={disabled || !locked} onClick={() => toggle(locked)}>{locked && value.includes(locked) ? 'Take back' : act}</button>
        )}
      </ArenaStage>
      <div className="arena-list" aria-live="polite">
        <strong>{blast ? 'Destroyed' : 'Marked'}: {value.length}</strong>
        {value.map((id) => (
          <button type="button" key={id} disabled={disabled} title="Take back" onClick={() => toggle(id)}>
            <span>{textOf(id)}</span>
            {solved && result.notes?.[id] ? <em>{result.notes[id]}</em> : <b aria-hidden="true">✕</b>}
          </button>
        ))}
      </div>
    </>
  )
}
export const CometBoard = (props) => <AimBoard {...props} options={COMETS} name="Mission" act="Fire! 🔥" />
export const LawBoard = (props) => <AimBoard {...props} options={COMETS} name="Case" act="Fire! 🔥" />
export const TrickBoard = (props) => <AimBoard {...props} options={HUNT} name="Place" act="Mark 🚩" />
export const RiskBoard = (props) => <AimBoard {...props} options={HUNT} name="Mission" act="Mark 🚩" />

// One item after another gets one of the choices. value: { item: choice }
function ChooseBoard({ level, choices: shared, engine, options, value, onChange, result, solved, disabled, question }) {
  const next = (answers) => level.items.find((item) => !answers[item.id])?.id ?? null
  const [now, setNow] = useState(() => next(value))
  const [choice, setChoice] = useState(null) // chosen, and the picture is still moving
  const index = level.items.findIndex((item) => item.id === now)
  // The lanes or boxes of the level, or the answers of this item only.
  const choicesOf = (item) => shared ?? item.options
  const choices = choicesOf(level.items[Math.max(0, index)])
  const chosen = (item) => choicesOf(item).findIndex((one) => one.id === value[item.id])

  function save(id) {
    if (now === null || !id) return
    const answers = { ...value, [now]: id }
    setChoice(null)
    setNow(next(answers))
    onChange(answers)
  }
  const choose = (id) => { if (now !== null && !disabled) setChoice(id) }

  return (
    <>
      <Clue name="Mission">{level.title}</Clue>
      <ArenaStage
        engine={engine} options={options} level={level} disabled={disabled} onTap={choose}
        state={{ index: Math.max(0, index), choice, finished: now === null, solved, picks: value, wrong: Boolean(result && !solved) }}
        onEvent={(name) => { if (name === 'pass') save(choice) }}
        labels={choices.map(({ id, name }, i) => ({ id, text: name, className: `color-${i} ${choice === id ? 'is-on' : ''}` }))}
      >
        {({ failed }) => (
          <>
            <p className="arena-now" role="status">
              {now === null
                ? (solved ? '🏆 Perfect!' : 'Everything has an answer. Check it, or tap one below to change it.')
                : <><b>{index + 1} / {level.items.length}</b> {level.items[index].text}</>}
            </p>
            {failed && choice && <button type="button" className="arena-fire" onClick={() => save(choice)}>Next →</button>}
          </>
        )}
      </ArenaStage>
      <div className="arena-choices" role="group" aria-label={question}>
        {choices.map(({ id, name }, i) => (
          <button type="button" key={id} className={`color-${i}`} aria-pressed={choice === id} disabled={disabled || now === null} onClick={() => choose(id)}>{name}</button>
        ))}
      </div>
      <ol className="arena-list">
        {level.items.filter((item) => value[item.id]).map((item) => (
          <li key={item.id}>
            <button type="button" disabled={disabled} aria-label={`Change: ${item.text}`} className={now === item.id ? 'is-now' : ''} onClick={() => { setChoice(null); setNow(item.id) }}>
              <span>{item.text}</span>
              <em className={`color-${chosen(item)}`}>{choicesOf(item)[chosen(item)].name}</em>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}
const AINA = { hero: 'aina', city: 0x3b2a78 }
const PACKET = { hero: 'analyst', city: 0x0f5a6e }
const PLAIN = {}
export const HatBoard = (props) => <ChooseBoard {...props} choices={props.level.lanes} engine="run" options={props.look ?? AINA} question="Choose a lane" />
export const DashBoard = (props) => <ChooseBoard {...props} choices={props.level.lanes} engine="run" options={PACKET} question="Choose a lane" />
export const RobotBoard = (props) => <ChooseBoard {...props} choices={props.level.bins} engine="sort" options={PLAIN} question="Choose a box" />
export const BridgeBoard = (props) => <ChooseBoard {...props} engine="bridge" options={props.look} question="Choose a glass plate" />

// Every place gets its own protection. value: { place: card }
const CITY = { night: 0x1d1545 }
const BUILDING = { night: 0x123a4a }
function GuardBoard({ level, value, onChange, result, solved, disabled, options }) {
  const [chosen, setChosen] = useState(level.places[0].id)
  const place = level.places.find((item) => item.id === chosen)
  const cardOf = (id) => level.cards.find((card) => card.id === id)

  function give(card) {
    // A card can be in one place only.
    const placed = Object.fromEntries(Object.entries(value).filter(([id, other]) => id !== chosen && other !== card))
    if (value[chosen] !== card) placed[chosen] = card
    onChange(placed)
    const open = level.places.find((item) => !placed[item.id])
    if (open && placed[chosen]) setChosen(open.id)
  }

  return (
    <>
      <Clue name="Mission">{level.title}</Clue>
      <ArenaStage
        engine="guard" options={options} level={level} disabled={disabled} onTap={setChosen}
        state={{ placed: value, chosen, solved, wrong: Boolean(result && !solved) }}
        labels={level.places.map(({ id, name }) => ({ id, text: value[id] ? `✅ ${name}` : name, pressed: chosen === id, className: `${value[id] ? 'is-safe' : 'is-danger'} ${chosen === id ? 'is-on' : ''}`, onClick: () => setChosen(id) }))}
      />
      <div className="arena-place" role="status">
        <h3>{place.name}</h3>
        <p>⚠️ {place.text}</p>
        {value[chosen] && <p><strong>🛡️ {cardOf(value[chosen]).name}</strong></p>}
      </div>
      {!solved && <p className="game-label">Choose the protection for this place. Tap it again to take it back.</p>}
      <div className="arena-cards">
        {level.cards.map((card) => {
          const at = level.places.find((item) => value[item.id] === card.id)
          return (
            <button type="button" key={card.id} aria-pressed={value[chosen] === card.id} disabled={disabled} className={at ? 'is-used' : ''} onClick={() => give(card.id)}>
              <img src={pictureUrl(card.picture)} alt="" /><span>{card.name}</span>{at && <small>{at.name}</small>}
            </button>
          )
        })}
      </div>
    </>
  )
}
export const CityBoard = (props) => <GuardBoard {...props} options={props.look ?? CITY} />
export const LockdownBoard = (props) => <GuardBoard {...props} options={BUILDING} />

// Aim at one island, then fire. value: id
const PATCH = { ball: 'patch' }
const KEY = { ball: 'key' }
function CannonBoard({ level, value, onChange, result, solved, disabled, options }) {
  const [shots, setShots] = useState({ result: null, count: 0 })
  if (result && result !== shots.result) setShots({ result, count: shots.count + 1 })
  return (
    <>
      <Clue name="Target">{level.question}</Clue>
      <ArenaStage
        engine="cannon" options={options} level={level} disabled={disabled} onTap={onChange}
        state={{ choice: value, shot: shots.count, hit: solved }}
        labels={level.options.map(({ id, text }) => ({ id, text, pressed: value === id, className: value === id ? 'is-on' : '', onClick: () => onChange(id) }))}
      />
      {!solved && <p className="arena-hint">{value ? 'The cannon is ready.' : 'Tap an island to aim at it.'}</p>}
    </>
  )
}
export const PatchBoard = (props) => <CannonBoard {...props} options={PATCH} />
export const KeyBoard = (props) => <CannonBoard {...props} options={KEY} />

// Parts go on each other, the first one at the bottom. value: { part: place }, and the places are 1, 2, 3...
const ROCKET = { style: 'rocket' }
const BASE = { style: 'base' }
function StackBoard({ level, value, onChange, result, solved, disabled, options }) {
  const order = Object.keys(value).sort((a, b) => value[a] - value[b])
  const number = (ids) => Object.fromEntries(ids.map((id, i) => [id, String(i + 1)]))
  const take = (id) => onChange(number(order.filter((item) => item !== id)))
  return (
    <>
      <Clue name="Mission">{level.title}</Clue>
      <div className="arena-stack">
        <div>
          <ArenaStage
            engine="stack" options={options} level={level} disabled={disabled} onTap={take}
            state={{ order, solved, wrong: Boolean(result && !solved) }}
            labels={level.items.map(({ id, text }) => ({ id, text: value[id] ? `${value[id]}. ${text}` : text, className: value[id] ? 'is-part' : 'is-part is-missing', onClick: value[id] ? () => take(id) : undefined }))}
          />
        </div>
        <div>
          <p className="game-label">{solved ? 'Every part is in its place.' : 'Tap the parts in the right order. The first one goes to the bottom. Tap a part of the building to take it away.'}</p>
          <div className="arena-parts">
            {level.items.filter((item) => !value[item.id]).map((item) => (
              <button type="button" key={item.id} disabled={disabled} onClick={() => onChange(number([...order, item.id]))}>{item.text}</button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
export const RocketBoard = (props) => <StackBoard {...props} options={ROCKET} />
export const BaseBoard = (props) => <StackBoard {...props} options={BASE} />

// A boss, and the answers are the powers of the hero. value: id
export function BattleBoard({ level, value, onChange, result, solved, disabled, look }) {
  const [shots, setShots] = useState({ result: null, count: 0 })
  if (result && result !== shots.result) setShots({ result, count: shots.count + 1 })
  return (
    <>
      <ArenaStage engine="battle" options={look} level={level} disabled={disabled} state={{ choice: value, shot: shots.count, hit: solved }} labels={NO_LABELS}>
        {() => <p className="arena-now"><b>⚔️</b> {level.question}</p>}
      </ArenaStage>
      <div className="arena-choices is-powers" role="group" aria-label="Choose your power">
        {level.options.map(({ id, text }, i) => (
          <button type="button" key={id} className={`color-${i}`} aria-pressed={value === id} disabled={disabled} onClick={() => onChange(id)}>{text}</button>
        ))}
      </div>
    </>
  )
}
const NO_LABELS = []

// A claw machine: the right things have to come out. value: [ids]
export function ClawBoard({ level, value, onChange, result, solved, disabled, look }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
  return (
    <>
      <Clue name="Mission">{level.mission}</Clue>
      <div className="arena-claw">
        <ArenaStage
          engine="claw" options={look} level={level} state={{ done: value, solved }} disabled={disabled} onTap={toggle}
          labels={level.items.map(({ id, text }) => ({ id, text, pressed: value.includes(id), className: value.includes(id) ? 'is-safe' : '', onClick: () => toggle(id) }))}
        />
      </div>
      <div className="arena-list" aria-live="polite">
        <strong>Your prizes: {value.length}</strong>
        {value.map((id) => (
          <button type="button" key={id} disabled={disabled} title="Put back" onClick={() => toggle(id)}>
            <span>{level.items.find((item) => item.id === id).text}</span>
            {solved && result.notes?.[id] ? <em>{result.notes[id]}</em> : <b aria-hidden="true">✕</b>}
          </button>
        ))}
      </div>
    </>
  )
}
