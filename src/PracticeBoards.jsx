/** @jsxImportSource react */
// Only t() translates here: the answers and the words that students spell stay in English.
import { useState } from 'react'
import { useDrag } from './lib/useDrag'
import { partText } from './lib/practice'
import { t } from './lang'

// The boards of the Quiz Games. onChange gets the answer as a list of texts, or null
// while it is not complete. marks says which parts of the last answer were right.

const markClass = (mark) => (mark === undefined ? '' : mark ? 'right' : 'wrong')

function ChoiceBoard({ question, onChange, marks, answer, disabled }) {
  const [tried, setTried] = useState([])
  const options = question.style === 'truefalse' ? [['true', t('👍 True')], ['false', t('👎 False')]] : question.chips.map((text) => [text, t(text)])
  const last = marks && answer?.[0]
  const wrong = last && !marks[0] && !tried.includes(last) ? [...tried, last] : tried
  return (
    <div className={`practice-options ${question.style}`}>
      {options.map(([value, text]) => (
        <button
          type="button" key={value} aria-pressed={answer?.[0] === value} disabled={disabled || wrong.includes(value)}
          className={last === value ? markClass(marks[0]) : wrong.includes(value) ? 'wrong' : ''}
          onClick={() => { setTried(wrong); onChange([value]) }}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function PickBoard({ question, onChange, marks, answer, disabled }) {
  const picked = answer ?? []
  function toggle(text) {
    const next = picked.includes(text) ? picked.filter((other) => other !== text) : [...picked, text]
    onChange(next.length ? next : null)
  }
  return (
    <>
      <p className="practice-count">{t(`${picked.length} of ${question.count} chosen`)}</p>
      <div className="practice-options pick">
        {question.chips.map((text) => (
          <button
            type="button" key={text} aria-pressed={picked.includes(text)} disabled={disabled}
            className={marks && picked.includes(text) ? markClass(marks[picked.indexOf(text)]) : ''}
            onClick={() => toggle(text)}
          >
            {t(text)}
          </button>
        ))}
      </div>
    </>
  )
}

function ScrambleBoard({ question, onChange, marks, disabled }) {
  const [used, setUsed] = useState([]) // places of the letters, in the order they were tapped
  function change(next) {
    setUsed(next)
    onChange(next.length === question.chips.length ? [next.map((place) => question.chips[place]).join('')] : null)
  }
  return (
    <>
      <div className={`practice-word ${marks ? markClass(marks[0]) : ''}`} aria-label={t('Your word')}>
        {question.chips.map((_, i) => (
          <button type="button" key={i} disabled={disabled || used[i] === undefined} aria-label={used[i] === undefined ? t(`Letter ${i + 1}: empty`) : t(`Take back ${question.chips[used[i]]}`)} onClick={() => change(used.filter((_, k) => k !== i))}>
            {question.chips[used[i]] ?? ''}
          </button>
        ))}
      </div>
      <div className="practice-tray letters">
        {question.chips.map((letter, i) => (
          <button type="button" className="practice-chip" key={i} disabled={disabled || used.includes(i)} onClick={() => change([...used, i])}>{letter}</button>
        ))}
      </div>
    </>
  )
}

// Match, sort, blanks and order: cards that go from a tray into places.
function CardBoard({ question, onChange, marks, disabled }) {
  const { style, chips, slots, parts } = question
  const many = style === 'sort'                          // a box takes more than one card
  const quick = style === 'blanks' || style === 'order'  // a tap fills the next empty place
  const count = style === 'blanks' ? parts.length - 1 : style === 'order' ? chips.length : slots.length
  const [places, setPlaces] = useState(() => chips.map(() => null)) // the place of every card
  const [chosen, setChosen] = useState(null)
  const cardIn = (place) => places.indexOf(place)

  // The answer, with the card of every part, so that its mark finds the way back.
  const partsOf = (now) => (many
    ? now.flatMap((place, card) => (place === null ? [] : [{ card, text: `${slots[place]}>${chips[card]}` }]))
    : Array.from({ length: count }, (_, place) => ({ card: now.indexOf(place), text: chips[now.indexOf(place)] })))
  const given = partsOf(places)

  function put(card, place) {
    const next = [...places]
    if (place !== null && !many && cardIn(place) >= 0) next[cardIn(place)] = places[card]
    next[card] = place
    setPlaces(next)
    setChosen(null)
    const full = many ? next.every((item) => item !== null) : Array.from({ length: count }, (_, i) => i).every((i) => next.includes(i))
    onChange(full ? partsOf(next).map((part) => part.text) : null)
  }

  const { handlers, dragging } = useDrag((card, drop) => {
    if (disabled || drop === null) return
    put(card, drop === 'tray' ? null : Number(drop))
  })

  function tapCard(card) {
    if (chosen !== null && chosen !== card && places[card] !== null) put(chosen, places[card])
    else if (places[card] !== null) put(card, null)
    else if (quick) {
      const empty = Array.from({ length: count }, (_, i) => i).find((i) => !places.includes(i))
      if (empty === undefined) setChosen(chosen === card ? null : card)
      else put(card, empty)
    } else setChosen(chosen === card ? null : card)
  }

  const card = (id) => (
    <button
      type="button" key={id} disabled={disabled} aria-pressed={chosen === id} {...handlers(id, () => tapCard(id))}
      className={`practice-chip ${dragging === id ? 'dragging' : ''} ${marks && places[id] !== null ? markClass(marks[given.findIndex((part) => part.card === id)]) : ''}`}
    >
      {t(chips[id])}
    </button>
  )

  const slot = (place, name) => (cardIn(place) >= 0
    ? <span className="practice-slot full" data-drop={place}>{card(cardIn(place))}</span>
    : <button type="button" className="practice-slot" data-drop={place} disabled={disabled} aria-label={t(`Put the card here: ${name}`)} onClick={() => chosen !== null && put(chosen, place)} />)

  return (
    <div className={`practice-cards ${chosen !== null || dragging !== undefined ? 'carrying' : ''}`}>
      {style === 'match' && (
        <ul className="practice-pairs">
          {slots.map((text, i) => <li key={text}><span>{t(text)}</span>{slot(i, text)}</li>)}
        </ul>
      )}
      {style === 'order' && (
        <ol className="practice-steps">
          {chips.map((_, i) => <li key={i}><b>{i + 1}</b>{slot(i, `place ${i + 1}`)}</li>)}
        </ol>
      )}
      {style === 'blanks' && (
        <p className="practice-text">
          {parts.map((text, i) => <span key={i}>{partText(text)}{i < count && slot(i, `blank ${i + 1}`)}</span>)}
        </p>
      )}
      {many && (
        <div className="practice-boxes">
          {slots.map((name, i) => (
            <section key={name} data-drop={i}>
              <button type="button" disabled={disabled} aria-label={t(`Put the card in ${name}`)} onClick={() => chosen !== null && put(chosen, i)}>{t(name)}</button>
              {chips.map((_, id) => (places[id] === i ? card(id) : null))}
            </section>
          ))}
        </div>
      )}
      <div className="practice-tray" data-drop="tray">
        {chips.map((_, id) => (places[id] === null ? card(id) : null))}
        {places.every((place) => place !== null) && <small>{t('All cards are placed.')}</small>}
      </div>
    </div>
  )
}

function SearchBoard({ question, onChange, marks, disabled }) {
  const { grid, slots } = question
  const [found, setFound] = useState(() => slots.map(() => null)) // cells of the word for each clue
  const [active, setActive] = useState(0)
  const [first, setFirst] = useState(null)
  const word = (cells) => cells.map(([r, c]) => grid[r][c]).join('')

  // The cells in a straight line, or null.
  function line([r1, c1], [r2, c2]) {
    if (r1 !== r2 && c1 !== c2) return null
    const length = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1)) + 1
    // Words are always read from left to right or from top to bottom.
    return Array.from({ length }, (_, i) => (r1 === r2 ? [r1, Math.min(c1, c2) + i] : [Math.min(r1, r2) + i, c1]))
  }

  function change(next) {
    setFound(next)
    const empty = next.findIndex((cells) => !cells)
    if (empty >= 0) setActive(next[active] ? empty : active)
    onChange(empty < 0 ? next.map(word) : null)
  }

  function finish(from, to) {
    const cells = line(from, to)
    setFirst(null)
    if (cells && cells.length > 1) change(found.map((old, i) => (i === active ? cells : old)))
  }

  const { handlers } = useDrag((id, drop) => {
    if (!disabled && drop?.includes('-')) finish(id.split('-').map(Number), drop.split('-').map(Number))
  })

  function tap(cell) {
    if (first) finish(first, cell)
    else setFirst(cell)
  }

  const clueOf = (r, c) => found.findIndex((cells) => cells?.some(([y, x]) => y === r && x === c))
  return (
    <div className="practice-search">
      <ol>
        {slots.map((clue, i) => (
          <li key={clue}>
            <button type="button" disabled={disabled} aria-pressed={active === i} className={marks ? markClass(marks[i]) : ''} onClick={() => setActive(i)}>
              {t(clue)} <strong>{found[i] ? word(found[i]) : '?'}</strong>
            </button>
          </li>
        ))}
      </ol>
      <div className="practice-grid" style={{ gridTemplateColumns: `repeat(${grid.length}, 1fr)` }}>
        {grid.flatMap((row, r) => [...row].map((letter, c) => {
          const clue = clueOf(r, c)
          const { style, ...events } = handlers(`${r}-${c}`, () => tap([r, c])) // the letter itself does not move
          return (
            <button
              type="button" key={`${r}-${c}`} data-drop={`${r}-${c}`} disabled={disabled} {...events}
              aria-label={t(`${letter}, row ${r + 1}, column ${c + 1}`)}
              className={`${first?.[0] === r && first?.[1] === c ? 'first' : ''} ${clue >= 0 ? `found ${marks ? markClass(marks[clue]) : ''}` : ''} ${style ? 'first' : ''}`}
            >
              {letter}
            </button>
          )
        }))}
      </div>
    </div>
  )
}

const BOARDS = { choice: ChoiceBoard, truefalse: ChoiceBoard, pick: PickBoard, scramble: ScrambleBoard, search: SearchBoard }

export default function PracticeBoard(props) {
  const Board = BOARDS[props.question.style] ?? CardBoard
  return <Board {...props} />
}
