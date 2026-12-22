import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { GAMES } from './games'
import GameShell from './GameShell'
import Stars from './Stars'
import { PhishBoard, TowerBoard, KindBoard, RiverBoard, RolesBoard } from './GameBoards'
import {
  ZooBoard, TrainBoard, TempleBoard, CableBoard, OfficeBoard, PatrolBoard, WheelBoard, ChatBoard, GateBoard, ShopBoard,
} from './ArcadeBoards'
import { shopCost } from './lib/shopCost'
import './Arcade.css'

const setAnswer = (value) => ({ set: value })
const mapAnswer = (value) => ({ map: value })
const choiceAnswer = (value) => ({ choice: value })
const complete = (list) => (value, level) => Object.keys(value).length === level[list].length
const rightOf = (what) => ({ found, total }) => [`${found} of ${total} ${what} right.`]
const labelled = (value, level) => Object.keys(value).length === level.people.length

// How each game plays: its board, an empty answer, when the answer can be sent,
// the text of the button, and what to say about a wrong answer.
const PLAY = {
  phish: {
    Board: PhishBoard,
    empty: [],
    answer: (value) => ({ set: value }),
    ready: () => true,
    button: (value) => (value.length ? `Report ${value.length} red flag${value.length === 1 ? '' : 's'} 🚩` : 'This message is safe ✅'),
    wrong: ({ found, extra }) => [
      found > 0 && `You found ${found} red flag${found === 1 ? '' : 's'}, but that is not everything.`,
      extra > 0 && `${extra} part${extra === 1 ? '' : 's'} that you marked ${extra === 1 ? 'is' : 'are'} fine.`,
    ],
  },
  tower: {
    Board: TowerBoard,
    empty: [],
    answer: (value) => ({ set: value }),
    ready: (value) => value.length === 4,
    button: () => 'Test the Tower 🏰',
    wrong: ({ found }) => [`${found} of your 4 blocks ${found === 1 ? 'is' : 'are'} strong.`],
  },
  kind: {
    Board: KindBoard,
    empty: {},
    answer: (value) => ({ map: value }),
    ready: labelled,
    button: () => 'Send Answers 💌',
    wrong: ({ found, total }) => [`${found} of ${total} answers are right.`],
  },
  river: {
    Board: RiverBoard,
    empty: '',
    answer: (value) => ({ choice: value }),
    ready: Boolean,
    button: () => 'Jump! 💦',
    wrong: () => ['Splash! That stone was false.'],
  },
  roles: {
    Board: RolesBoard,
    empty: {},
    answer: (value) => ({ map: value }),
    ready: labelled,
    button: () => 'Close the Case 🔎',
    wrong: ({ found, total }) => [`${found} of ${total} roles are right.`],
  },
  zoo: {
    Board: ZooBoard, empty: '', answer: choiceAnswer, ready: Boolean,
    button: () => 'Lock the Cage 🔒',
    wrong: () => ['It jumped out of the cage!'],
  },
  train: {
    Board: TrainBoard, empty: {}, answer: mapAnswer, ready: complete('cars'),
    button: () => 'Send the Train 🚂',
    wrong: ({ found, total }) => [`${found} of ${total} wagons are in the right place.`],
  },
  temple: {
    Board: TempleBoard, empty: {}, answer: mapAnswer, ready: complete('items'),
    button: () => 'Check the Temples ⚖️',
    wrong: rightOf('cards are'),
  },
  cable: {
    Board: CableBoard, empty: {}, answer: mapAnswer, ready: complete('left'),
    button: () => 'Switch On ⚡',
    wrong: rightOf('cables are'),
  },
  office: {
    Board: OfficeBoard, empty: [], answer: setAnswer, ready: (value) => value.length > 0,
    button: (value) => `Report ${value.length} danger${value.length === 1 ? '' : 's'} ⚠️`,
    wrong: ({ found, total, extra }) => [
      found < total && `You found ${found} of ${total} dangers.`,
      extra > 0 && `${extra} thing${extra === 1 ? '' : 's'} that you marked ${extra === 1 ? 'is' : 'are'} fine.`,
    ],
  },
  patrol: {
    Board: PatrolBoard, empty: {}, answer: mapAnswer, ready: complete('packets'),
    button: () => 'Open the Gate 🚦',
    wrong: rightOf('packets are'),
  },
  wheel: {
    Board: WheelBoard, empty: '0', answer: choiceAnswer, ready: (value) => value !== '0',
    button: () => 'Open the Safe 🔓',
    wrong: () => ['The safe stays closed.'],
  },
  chat: {
    Board: ChatBoard, empty: {}, answer: mapAnswer, ready: complete('rounds'),
    button: () => 'Send the Report 🚨',
    wrong: ({ found, total }) => [`${found} of ${total} replies are safe.`],
  },
  gate: {
    Board: GateBoard, empty: [], answer: setAnswer, ready: () => true,
    button: (value) => (value.length ? `Install with ${value.length} permission${value.length === 1 ? '' : 's'} 📲` : 'Install with no permissions 📲'),
    wrong: ({ found, total, extra }) => [
      found < total && 'The app cannot do its job yet.',
      extra > 0 && `${extra} permission${extra === 1 ? '' : 's'} too many.`,
    ],
  },
  shop: {
    Board: ShopBoard, empty: [], answer: setAnswer,
    ready: (value, level) => value.length > 0 && shopCost(value, level) <= level.budget,
    button: () => 'Pay 🪙',
    wrong: () => ['A threat is still open, or you paid too much for one.'],
  },
}

export default function CyberGame() {
  const { gamePath } = useParams()
  const game = GAMES.find((item) => item.path === gamePath)
  if (!game) return <p>This game does not exist.</p>

  async function startGame() {
    const { data, error } = await supabase.rpc('start_cyber_game', { p_game: game.id })
    return error ? { error } : { id: data.play_id, levels: data.levels }
  }

  return <GameShell key={game.id} game={game} onStart={startGame} Level={CyberLevel} />
}

function CyberLevel({ game, playId, level, number, isLast, onDone }) {
  const play = PLAY[game.id]
  const [value, setValue] = useState(play.empty)
  const [mistakes, setMistakes] = useState(0)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null) // the answer of the database
  const [error, setError] = useState('')
  const feedbackRef = useRef(null)
  const solved = Boolean(result?.is_correct)

  useEffect(() => {
    if (result) feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [result])

  function change(next) {
    setValue(next)
    setResult(null)
    setError('')
  }

  async function send() {
    setError('')
    setSending(true)
    const { data, error: sendError } = await supabase.rpc('answer_cyber_game', {
      p_play_id: playId, p_level: number + 1, p_answer: play.answer(value),
    })
    setSending(false)
    if (sendError) {
      setError(`Could not check the answer: ${sendError.message}`)
      return
    }
    setResult(data)
    if (!data.is_correct) setMistakes(mistakes + 1)
  }

  return (
    <>
      <play.Board
        level={level}
        number={number}
        value={value}
        onChange={change}
        result={result}
        solved={solved}
        disabled={sending || solved}
      />

      <div className="game-actions" ref={feedbackRef}>
        {error && <div className="game-feedback wrong" role="alert"><p>{error}</p></div>}
        {result && (
          <div className={`game-feedback ${solved ? 'right' : 'wrong'}`} role="status">
            {solved
              ? <><Stars count={Math.max(1, 3 - mistakes)} /><p><strong>Well done!</strong> {result.feedback}</p></>
              : <p><strong>{play.wrong(result).filter(Boolean).join(' ') || 'Not quite.'}</strong> {result.feedback}</p>}
          </div>
        )}
        {solved ? (
          <button className="primary-btn" autoFocus onClick={() => onDone(result.stars)}>{isLast ? 'Finish 🏆' : game.next}</button>
        ) : (
          <button className="primary-btn" disabled={sending || Boolean(result) || !play.ready(value, level)} onClick={send}>
            {sending ? 'Checking...' : play.button(value)}
          </button>
        )}
      </div>
    </>
  )
}
