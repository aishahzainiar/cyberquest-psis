import { useState } from 'react'
import { pictureUrl } from './noteArt'

// One board for each Cyber Game. All of them get:
// level (from the database), number (from 0), value and onChange (the player's answer),
// result (after sending), solved and disabled.

const toggle = (list, item) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item])

const PART_NAMES = { from: 'From', subject: 'Subject', link: 'Link', file: 'File' }

export function PhishBoard({ level, number, value, onChange, result, solved, disabled }) {
  return (
    <>
      <div className="lagoon" aria-hidden="true">
        <img className="lagoon-byte" src={pictureUrl('🤖')} alt="" />
        <span className="lagoon-boat"></span>
        {Array.from({ length: number + (solved ? 1 : 0) }, (_, i) => (
          <img className="lagoon-fish" key={i} src={pictureUrl('🐟')} alt="" style={{ left: `${26 + i * 7}%`, top: `${58 + (i % 3) * 11}%`, animationDelay: `${-i * 0.7}s` }} />
        ))}
      </div>
      <p className="game-clue"><strong>Clue</strong> {level.fact}</p>
      <div className="mail">
        <div className="mail-bar"><i></i><i></i><i></i><span>{level.channel}</span></div>
        {level.parts.map((part) => {
          const marked = value.includes(part.id)
          return (
            <button
              type="button"
              key={part.id}
              className={`mail-part ${part.kind} ${marked ? 'marked' : ''}`}
              aria-pressed={marked}
              disabled={disabled}
              onClick={() => onChange(toggle(value, part.id))}
            >
              {PART_NAMES[part.kind] && <small>{PART_NAMES[part.kind]}</small>}
              <span>{part.text}</span>
              {marked && <b aria-hidden="true">🚩</b>}
              {solved && result.notes[part.id] && <em>{result.notes[part.id]}</em>}
            </button>
          )
        })}
      </div>
    </>
  )
}

const TOWER_SIZE = 4

export function TowerBoard({ level, value, onChange, result, solved, disabled }) {
  // Each weak block lets the hacker climb one step.
  const climbed = result && !solved ? TOWER_SIZE - result.found : 0

  return (
    <div className="tower-game">
      <div className={`tower ${solved ? 'solved' : ''} ${climbed ? 'attacked' : ''}`}>
        <img className="tower-treasure" src={pictureUrl('💎')} alt="" />
        <div className="tower-blocks" aria-label="Your password tower">
          {Array.from({ length: TOWER_SIZE }, (_, i) => {
            const block = value[TOWER_SIZE - 1 - i]
            return block
              ? <button type="button" key={i} className="tower-block" disabled={disabled} aria-label={`Take away ${block}`} onClick={() => onChange(value.filter((item) => item !== block))}>{block}</button>
              : <span key={i} className="tower-block empty">?</span>
          })}
        </div>
        <img className="tower-hacker" src={pictureUrl('🦹')} alt="" style={{ bottom: `${8 + climbed * 17}%` }} />
        <span className="tower-ground"></span>
      </div>

      <div className="tower-side">
        <div className="owner">
          <img src={pictureUrl(level.picture)} alt="" />
          <div>
            <strong>A password for {level.name}</strong>
            <ul>{level.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
          </div>
        </div>
        <p className="game-label">Pick 4 strong blocks</p>
        <div className="block-pile">
          {level.blocks.map((block) => (
            <button
              type="button"
              key={block}
              className={value.includes(block) ? 'used' : ''}
              aria-pressed={value.includes(block)}
              disabled={disabled || (value.length === TOWER_SIZE && !value.includes(block))}
              onClick={() => onChange(toggle(value, block))}
            >
              {block}
            </button>
          ))}
        </div>
        {value.length > 0 && <p className="tower-password">Password: <code>{value.join('-')}</code></p>}
      </div>
    </div>
  )
}

// Three people with a message each; the player gives every one of them a label.
function PeopleBoard({ level, labels, value, onChange, disabled, card }) {
  return (
    <div className="people">
      {level.people.map((person) => {
        const chosen = labels.find((label) => label.id === value[person.id])
        return (
          <fieldset key={person.id} className={`person ${card}`} disabled={disabled}>
            <legend>{person.name}</legend>
            <div className="person-face">
              <img src={pictureUrl(person.picture)} alt="" />
              {chosen && <img className="person-stamp" src={pictureUrl(chosen.picture)} alt="" />}
            </div>
            <blockquote>{person.text}</blockquote>
            <div className="person-labels">
              {labels.map((label) => (
                <label key={label.id}>
                  <input
                    type="radio"
                    name={`person-${person.id}`}
                    checked={value[person.id] === label.id}
                    onChange={() => onChange({ ...value, [person.id]: label.id })}
                  />
                  <span><img src={pictureUrl(label.picture)} alt="" />{label.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}

const ANSWERS = [
  { id: 'support', name: 'Support', picture: '💚' },
  { id: 'celebrate', name: 'Celebrate', picture: '🎉' },
  { id: 'stop', name: 'Stop the spread', picture: '✋' },
  { id: 'block', name: 'Block & report', picture: '🚫' },
]

export function KindBoard({ number, solved, ...board }) {
  const lit = number + (solved ? 1 : 0)
  return (
    <>
      <div className="village" role="img" aria-label={`${lit} of 8 houses are lit`}>
        {Array.from({ length: 8 }, (_, i) => <img key={i} className={i < lit ? 'lit' : ''} src={pictureUrl('🏡')} alt="" />)}
      </div>
      <PeopleBoard {...board} labels={ANSWERS} card="chat" />
    </>
  )
}

const ROLES = [
  { id: 'attacker', name: 'Hacker', picture: '🦹' },
  { id: 'victim', name: 'Victim', picture: '😟' },
  { id: 'defender', name: 'Defender', picture: '🛡️' },
  { id: 'insider', name: 'Insider threat', picture: '🎭' },
  { id: 'ethical', name: 'Ethical hacker', picture: '🎩' },
]

export function RolesBoard({ number, solved, ...board }) {
  return (
    <>
      <p className="game-clue"><strong>Case {number + 1}</strong> {board.level.title}{solved && ' · SOLVED ✅'}</p>
      <PeopleBoard {...board} labels={ROLES} card="suspect" />
    </>
  )
}

export function RiverBoard({ level, number, value, onChange, result, solved, disabled }) {
  const [options] = useState(() => [...level.options].sort(() => Math.random() - 0.5))
  const [sunk, setSunk] = useState([])
  const wrong = result && !solved ? value : null

  function choose(id) {
    if (wrong) setSunk([...sunk, wrong]) // a false stone does not come back
    onChange(id)
  }

  return (
    <>
      <p className="game-clue"><strong>Question</strong> {level.question}</p>
      <div className="river">
        <div className="river-bank far" aria-hidden="true">{number < 7 ? `${7 - number} more to cross` : 'The other side!'}</div>
        <div className="stones">
          {options.map((option) => {
            const isSunk = sunk.includes(option.id) || wrong === option.id
            const isHere = solved && value === option.id
            return (
              <button
                type="button"
                key={option.id}
                className={`stone ${value === option.id ? 'chosen' : ''} ${isSunk ? 'sunk' : ''}`}
                aria-pressed={value === option.id}
                disabled={disabled || isSunk}
                onClick={() => choose(option.id)}
              >
                {isHere && <img src={pictureUrl('🤖')} alt="" />}
                {option.text}
              </button>
            )
          })}
        </div>
        <div className="river-bank near" aria-hidden="true">{!solved && <img src={pictureUrl('🤖')} alt="" />}</div>
      </div>
    </>
  )
}
