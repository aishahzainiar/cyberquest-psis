import { useState } from 'react'
import { pictureUrl } from './noteArt'
import { caesar } from './lib/labTools'
import { shopCost } from './lib/shopCost'

// More boards for the Cyber Games. They get the same props as the ones in GameBoards.jsx.

const Picture = ({ of, ...props }) => <img src={pictureUrl(of)} alt="" {...props} />

function Clue({ name, children }) {
  return <p className="game-clue"><strong>{name}</strong> {children}</p>
}

const CREATURES = {
  virus: ['Virus', '🦠'], worm: ['Worm', '🐛'], trojan: ['Trojan', '🐴'], ransomware: ['Ransomware', '🔒'],
  spyware: ['Spyware', '👀'], adware: ['Adware', '📢'], keylogger: ['Keylogger', '⌨️'],
  rootkit: ['Rootkit', '🥷'], bomb: ['Logic bomb', '💣'],
}

export function ZooBoard({ level, value, onChange, solved, disabled }) {
  return (
    <>
      <div className="zoo-clues">
        <Picture of={solved ? CREATURES[value][1] : '❓'} className="zoo-creature" />
        <ul>{level.clues.map((clue) => <li key={clue}><span aria-hidden="true">🐾</span> {clue}</li>)}</ul>
      </div>
      <p className="game-label">Which cage does it belong in?</p>
      <div className="zoo-cages">
        {level.options.map((id) => (
          <button type="button" key={id} aria-pressed={value === id} disabled={disabled} onClick={() => onChange(id)}>
            <Picture of={CREATURES[id][1]} />{CREATURES[id][0]}
          </button>
        ))}
      </div>
    </>
  )
}

export function TrainBoard({ level, value, onChange, solved, disabled }) {
  // value is { wagon id: place }, and the places are always 1, 2, 3...
  const ordered = Object.keys(value).sort((a, b) => value[a] - value[b])
  const number = (ids) => Object.fromEntries(ids.map((id, i) => [id, String(i + 1)]))
  const textOf = (id) => level.cars.find((car) => car.id === id).text

  return (
    <>
      <Clue name="Route">{level.title}</Clue>
      <ol className={`train ${solved ? 'leaving' : ''}`} aria-label="Your train">
        <li className="engine"><Picture of="🚂" /></li>
        {level.cars.map((_, i) => (
          <li key={i}>
            {ordered[i]
              ? <button type="button" disabled={disabled} aria-label={`Take away wagon ${i + 1}: ${textOf(ordered[i])}`} onClick={() => onChange(number(ordered.filter((id) => id !== ordered[i])))}><b>{i + 1}</b>{textOf(ordered[i])}</button>
              : <span><b>{i + 1}</b></span>}
          </li>
        ))}
      </ol>
      {!solved && <p className="game-label">Tap the wagons in the right order. Tap a wagon on the train to take it away.</p>}
      <div className="wagon-yard">
        {level.cars.filter((car) => !value[car.id]).map((car) => (
          <button type="button" key={car.id} disabled={disabled} onClick={() => onChange(number([...ordered, car.id]))}>{car.text}</button>
        ))}
      </div>
    </>
  )
}

const TEMPLES = [
  ['c', 'Confidentiality', 'Only the right people can see it', '🔒'],
  ['i', 'Integrity', 'Nobody changed it', '⚖️'],
  ['a', 'Availability', 'It works when you need it', '⚡'],
]

export function TempleBoard({ level, value, onChange, disabled }) {
  const [picked, setPicked] = useState(null)
  const waiting = level.items.filter((item) => !value[item.id])
  const inHand = level.items.find((item) => item.id === picked) ?? waiting[0]

  function place(temple) {
    if (!inHand) return
    onChange({ ...value, [inHand.id]: temple })
    setPicked(null)
  }

  return (
    <>
      <div className="temple-hand" aria-live="polite">
        <small>{inHand ? 'Which goal is this about?' : 'All cards are placed. Tap a card to move it.'}</small>
        {inHand && <strong>{inHand.text}</strong>}
        {inHand && <span>{waiting.length} to place</span>}
      </div>
      <div className="temples">
        {TEMPLES.map(([id, name, meaning, picture]) => (
          <section key={id} className={`temple ${id}`}>
            <button type="button" className="temple-door" disabled={disabled || !inHand} onClick={() => place(id)}>
              <Picture of={picture} /><strong>{name}</strong><small>{meaning}</small>
            </button>
            {level.items.filter((item) => value[item.id] === id).map((item) => (
              <button type="button" key={item.id} className="temple-card" aria-pressed={picked === item.id} disabled={disabled} onClick={() => setPicked(picked === item.id ? null : item.id)}>{item.text}</button>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}

const WIRES = ['#ffd166', '#ff8fc7', '#5ee0ff', '#63e6be']

export function CableBoard({ level, value, onChange, disabled }) {
  const [picked, setPicked] = useState(level.left[0].id)
  const middle = (i) => ((i + 0.5) / level.left.length) * 100

  function plug(right) {
    // Each socket holds one cable, so another cable in it is pulled out.
    const next = Object.fromEntries(Object.entries(value).filter(([, socket]) => socket !== right))
    next[picked] = right
    onChange(next)
    setPicked((level.left.find((item) => !next[item.id]) ?? { id: picked }).id)
  }

  return (
    <>
      <Clue name="Connect">{level.title}</Clue>
      <div className="cables">
        <div className="cable-side">
          {level.left.map((item, i) => (
            <button type="button" key={item.id} aria-pressed={picked === item.id} disabled={disabled} style={{ '--wire': WIRES[i] }} onClick={() => setPicked(item.id)}>{item.text}</button>
          ))}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {level.left.map((item, i) => {
            const end = level.right.findIndex((socket) => socket.id === value[item.id])
            return end >= 0 && (
              <path key={item.id} stroke={WIRES[i]} vectorEffect="non-scaling-stroke" d={`M0 ${middle(i)} C50 ${middle(i)} 50 ${middle(end)} 100 ${middle(end)}`} />
            )
          })}
        </svg>
        <div className="cable-side">
          {level.right.map((socket) => {
            const from = level.left.findIndex((item) => value[item.id] === socket.id)
            return (
              <button type="button" key={socket.id} disabled={disabled} className={from >= 0 ? 'plugged' : ''} style={{ '--wire': WIRES[from] }} onClick={() => plug(socket.id)}>
                {socket.text}
                {from >= 0 && <span className="sr-only"> (connected to {level.left[from].text})</span>}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

const toggle = (list, id) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id])

export function OfficeBoard({ level, value, onChange, result, solved, disabled }) {
  return (
    <>
      <Clue name="Room">{level.title}</Clue>
      <div className="office">
        {level.items.map((item) => {
          const marked = value.includes(item.id)
          return (
            <button type="button" key={item.id} aria-pressed={marked} disabled={disabled} onClick={() => onChange(toggle(value, item.id))}>
              <Picture of={item.picture} />
              <span>{item.text}</span>
              {marked && <b aria-hidden="true">⚠️</b>}
              {solved && result.notes[item.id] && <em>{result.notes[item.id]}</em>}
            </button>
          )
        })}
      </div>
    </>
  )
}

export function PatrolBoard({ level, value, onChange, disabled }) {
  return (
    <>
      <div className="patrol-rules">
        <Picture of="👮" />
        <ul>{level.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      </div>
      <div className="lanes">
        {level.packets.map((packet) => (
          <fieldset key={packet.id} className={`lane ${value[packet.id] ?? ''}`} disabled={disabled}>
            <legend className="sr-only">{packet.name}: {packet.text}</legend>
            <div className="packet">
              <Picture of="📦" />
              <span><strong>{packet.name}</strong>{packet.text}</span>
            </div>
            <div className="lane-gate">
              {[['allow', '✓ Allow'], ['block', '✕ Block']].map(([id, name]) => (
                <label key={id} className={id}>
                  <input type="radio" name={`packet-${packet.id}`} checked={value[packet.id] === id} onChange={() => onChange({ ...value, [packet.id]: id })} />
                  <span>{name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </>
  )
}

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

function Ring({ radius, turn, className }) {
  return (
    <g className={className} style={{ transform: `rotate(${turn}deg)` }}>
      <circle r={radius + 9} />
      {LETTERS.map((letter, i) => (
        <text key={letter} y={-radius} transform={`rotate(${(i * 360) / 26})`} textAnchor="middle" dominantBaseline="central">{letter}</text>
      ))}
    </g>
  )
}

export function WheelBoard({ level, value, onChange, solved, disabled }) {
  const shift = Number(value)
  return (
    <>
      <Clue name="Clue">{level.clue}</Clue>
      <div className="safe">
        <svg viewBox="-112 -112 224 224" role="img" aria-label={`Cipher wheel, turned ${shift} steps`}>
          <Ring radius={96} turn={0} className="ring-out" />
          <Ring radius={70} turn={(shift * 360) / 26} className="ring-in" />
          <circle r="50" className="safe-door" />
          <text className="safe-lock" textAnchor="middle" dominantBaseline="central">{solved ? '🔓' : shift}</text>
        </svg>
        <div className="safe-side">
          <small>Secret message</small>
          <p className="safe-secret">{level.secret}</p>
          <small>Turned back by {shift}</small>
          <output className="safe-plain">{caesar(level.secret, -shift)}</output>
          <div className="safe-turn">
            <button type="button" aria-label="Turn back one step" disabled={disabled} onClick={() => onChange(String((shift + 25) % 26))}>◀</button>
            <input type="range" min="0" max="25" aria-label="Turn the wheel" value={shift} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
            <button type="button" aria-label="Turn forward one step" disabled={disabled} onClick={() => onChange(String((shift + 1) % 26))}>▶</button>
          </div>
        </div>
      </div>
    </>
  )
}

export function ChatBoard({ level, value, onChange, disabled }) {
  const answered = level.rounds.filter((round) => value[round.id]).length
  return (
    <div className="chat-phone">
      <div className="chat-top"><Picture of={level.picture} /><strong>{level.name}</strong></div>
      <div className="chat-body" aria-live="polite">
        <p className="chat-intro">{level.intro}</p>
        {level.rounds.slice(0, answered + 1).map((round) => {
          const reply = round.options.find((option) => option.id === value[round.id])
          return (
            <div key={round.id} className="chat-round">
              <p className="chat-them">{round.text}</p>
              {reply && <p className="chat-me">{reply.text}</p>}
              {!reply && (
                <div className="chat-replies" role="group" aria-label="Choose your reply">
                  {round.options.map((option) => (
                    <button type="button" key={option.id} disabled={disabled} onClick={() => onChange({ ...value, [round.id]: option.id })}>{option.text}</button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {answered > 0 && !disabled && <button type="button" className="chat-again" onClick={() => onChange({})}>↺ Start this chat again</button>}
    </div>
  )
}

const PERMISSIONS = [
  ['camera', 'Camera', '📷'], ['microphone', 'Microphone', '🎤'], ['location', 'Location', '📍'],
  ['contacts', 'Contacts', '📇'], ['photos', 'Photos and files', '🖼️'], ['notifications', 'Notifications', '🔔'],
]

export function GateBoard({ level, value, onChange, result, solved, disabled }) {
  return (
    <div className="app-gate">
      <div className="app-card">
        <Picture of={level.picture} />
        <h3>{level.name}</h3>
        <ul>{level.does.map((text) => <li key={text}>{text}</li>)}</ul>
      </div>
      <div className="app-switches">
        <p className="game-label">{level.name} asks for all of these. Switch on only what it needs.</p>
        {PERMISSIONS.map(([id, name, picture]) => (
          <button type="button" role="switch" key={id} aria-checked={value.includes(id)} disabled={disabled} onClick={() => onChange(toggle(value, id))}>
            <Picture of={picture} />
            <span>{name}{solved && result.notes[id] && <em>{result.notes[id]}</em>}</span>
            <i aria-hidden="true"></i>
          </button>
        ))}
      </div>
    </div>
  )
}

export function ShopBoard({ level, value, onChange, result, solved, disabled }) {
  const left = level.budget - shopCost(value, level)
  return (
    <>
      <div className="shop-top">
        <div>
          <p className="game-label">Protect: {level.place}</p>
          <ul>{level.threats.map((threat) => <li key={threat}><span aria-hidden="true">⚠️</span> {threat}</li>)}</ul>
        </div>
        <p className="shop-purse" role="status"><Picture of="🪙" /><strong>{left}</strong> of {level.budget} coins left</p>
      </div>
      <div className="shop-items">
        {level.items.map((item) => {
          const bought = value.includes(item.id)
          return (
            <button type="button" key={item.id} aria-pressed={bought} disabled={disabled || (!bought && item.cost > left)} onClick={() => onChange(toggle(value, item.id))}>
              <Picture of={item.picture} />
              <span><strong>{item.name}</strong>{solved && result.notes[item.id] ? result.notes[item.id] : item.text}</span>
              <b>{bought ? '🛡️ ' : ''}{item.cost} 🪙</b>
            </button>
          )
        })}
      </div>
    </>
  )
}
