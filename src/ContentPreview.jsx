import { useEffect, useState } from 'react'
import { contentError, fetchItems, gameOf } from './lib/content'
import { checkLevel, checkQuestion, checkTask } from './lib/checkAnswer'
import { checkPractice, expected, hideAnswer, readAnswer } from './lib/practice'
import { describeAnswer } from './lib/quizAnswers'
import { makeLevels } from './lib/beam'
import { makeSlides } from './lib/slides'
import { SIMULATORS } from './simWorkspaces'
import { WORKSPACES } from './labTypes'
import CyberLevel from './CyberLevel'
import ErrorCatcher from './ErrorCatcher'
import LabRoom from './LabRoom'
import MissionStep from './MissionStep'
import NoteDeck from './NoteDeck'
import NoteSlide from './NoteSlide'
import PracticeQuestion from './PracticeQuestion'
import PopQuiz from './PopQuiz'
import QuizQuestion from './QuizQuestion'
import SummitLevel from './SummitLevel'
import './App.css'
import './Student.css'
import './FlipNotes.css'
import './Games.css'
import './Practice.css'
import './Sims.css'

function NotePreview({ row }) {
  const [seen, setSeen] = useState({})
  return <NoteSlide note={row} seen={seen} onSee={(card) => setSeen((old) => ({ ...old, [card]: true }))} />
}

function PopPreview({ row }) {
  const [picked, setPicked] = useState([])
  return <PopQuiz quiz={row} picked={picked} onPick={(option) => setPicked([...picked, option])} />
}

const answerStep = (step) => async (option) => ({ data: { is_correct: option === step.correct_option, feedback: step.feedback[option] } })

function StepPreview({ row }) {
  const [solved, setSolved] = useState('')
  return solved
    ? <section className="student-note"><strong>✅ {row.options.find((option) => option.id === row.correct_option)?.text}</strong><p className="quiz-explanation">{solved}</p></section>
    : <MissionStep step={row} onAnswer={answerStep(row)} onSolved={(_, answer) => setSolved(answer.feedback)} />
}

function QuestionPreview({ row }) {
  const [answer, setAnswer] = useState()
  const [checked, setChecked] = useState(null)
  return (
    <section className="student-note quiz-question">
      <QuizQuestion question={row} answer={answer} onAnswer={(next) => { setAnswer(next); setChecked(null) }} />
      <div className="class-actions">
        <button type="button" className="class-btn primary" disabled={!answer} onClick={() => setChecked(checkQuestion(row, row._answer, answer))}>Check my answer</button>
      </div>
      {checked !== null && <p role="status"><strong>{checked ? '✅ Correct' : '❌ Not correct'}</strong></p>}
      <details className="lab-key">
        <summary>Show the right answer</summary>
        {row._answer ? <ul>{describeAnswer(row, row._answer).map((line) => <li key={line}><strong>{line}</strong></li>)}</ul> : <p>This question has no answer yet.</p>}
        <p>{row._explanation}</p>
      </details>
    </section>
  )
}

// A question of a test, in the shape of a quiz question.
const TestPreview = ({ row }) => (
  <QuestionPreview row={{ ...row, question_type: 'mcq', question_data: { options: row.options }, _answer: { option: row.correct_option }, _explanation: row.why }} />
)

function PracticePreview({ row }) {
  const [round, setRound] = useState(0)
  const [question, setQuestion] = useState(() => hideAnswer(row))
  function again() {
    setQuestion(hideAnswer(row))
    setRound(round + 1)
  }
  return (
    <>
      <div className="game practice">
        <PracticeQuestion key={round} question={question} isLast onSend={async (answer) => ({ data: checkPractice(row, answer) })} onDone={again} />
      </div>
      <details className="lab-key">
        <summary>Show the right answer</summary>
        <ul>{readAnswer(question, expected(row.style, row.data)).map((line) => <li key={line}><strong>{line}</strong></li>)}</ul>
        <p>{row.why}</p>
      </details>
    </>
  )
}

function LevelPreview({ row }) {
  const game = gameOf(row.game_id)
  const [round, setRound] = useState(0)
  async function send(given) {
    const result = checkLevel(row.answer, given)
    return { data: { ...result, feedback: result.is_correct ? row.why : row.careful, notes: row.answer.set ?? {} } }
  }
  return (
    <div className={`game scene-${game.board ?? game.id}`}>
      <CyberLevel key={round} game={game} level={row.level_data} number={0} isLast onSend={send} onDone={() => setRound(round + 1)} />
    </div>
  )
}

function SummitPreview({ row }) {
  const [level, setLevel] = useState(() => makeLevels([{ picture: row.picture, text: row.message, options: row.options }])[0])
  async function send(person) {
    const right = person === row.correct_person
    return { data: { is_correct: right, feedback: right ? row.why : row.careful } }
  }
  return (
    <div className="game scene-summit">
      <SummitLevel key={level.source.r + JSON.stringify(level.mirrors)} level={level} number={0} isLast onSend={send} onDone={() => setLevel(makeLevels([level.message])[0])} />
    </div>
  )
}

function useLoaded(load, key) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let mounted = true
    load().then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key says what is loaded
  }, [key])
  return data
}

function Loaded({ results, children }) {
  if (!results) return <p>Loading...</p>
  const error = results.find((result) => result.error)?.error
  if (error) return <div className="class-message error" role="alert">{contentError(error)}</div>
  return children(...results.map((result) => result.items))
}

function TopicPreview({ row }) {
  const [round, setRound] = useState(0)
  const results = useLoaded(() => Promise.all([fetchItems('note', { parent: row._id }), fetchItems('pop', { parent: row._id })]), row._id)
  return (
    <Loaded results={results}>
      {(notes, quizzes) => (notes.length === 0
        ? <p>This chapter has no notes yet.</p>
        : (
          <NoteDeck
            key={round} slides={makeSlides(notes, quizzes)} parts={notes.length} topicNumber={row.topic_number}
            placeKey={`cyberquest-preview-${row._id}`} freeToSkip saving={false} onFinish={() => setRound(round + 1)}
          />
        ))}
    </Loaded>
  )
}

function MissionPreview({ row }) {
  const [at, setAt] = useState(0)
  const results = useLoaded(() => Promise.all([fetchItems('step', { parent: row._id })]), row._id)
  return (
    <Loaded results={results}>
      {(steps) => (
        <>
          <p className="student-status">{row.description}</p>
          {steps[at] && <MissionStep key={steps[at]._id} step={steps[at]} onAnswer={answerStep(steps[at])} onSolved={() => setAt(at + 1)} />}
          {steps.length === 0 && <p>This case study has no decisions yet.</p>}
          {steps.length > 0 && !steps[at] && <p>✅ End of the case study. <button type="button" className="class-btn" onClick={() => setAt(0)}>Start again</button></p>}
        </>
      )}
    </Loaded>
  )
}

function LabPreview({ kind, row }) {
  const [answers, setAnswers] = useState(false)
  const [solved, setSolved] = useState({})
  const results = useLoaded(() => Promise.all([fetchItems(kind, { id: row._id }), fetchItems(`${kind}_task`, { parent: row._id })]), row._id)
  return (
    <Loaded results={results}>
      {([lab], tasks) => (
        <>
          <div className="class-actions content-tabs">
            <button type="button" className="class-btn" aria-pressed={!answers} onClick={() => setAnswers(false)}>🎓 Try it like a student</button>
            <button type="button" className="class-btn" aria-pressed={answers} onClick={() => setAnswers(true)}>🔑 See all answers</button>
          </div>
          <LabRoom
            key={String(answers)}
            eyebrow="PREVIEW"
            lab={lab}
            tasks={tasks}
            solved={solved}
            answers={answers ? tasks : undefined}
            Workspace={kind === 'sim' ? SIMULATORS[lab.tool] : WORKSPACES[lab.world.workspace]}
            onCheck={async (number, given) => {
              const task = tasks.find((item) => item.task_number === number)
              return { data: { is_correct: checkTask(task.answer, given), feedback: task.why } }
            }}
            onSolved={(done) => setSolved({ ...solved, [done.task_number]: done })}
            onError={contentError}
          >
            <h2>🏆 Every task works!</h2>
            <button type="button" className="class-btn" onClick={() => setSolved({})}>Start again</button>
          </LabRoom>
        </>
      )}
    </Loaded>
  )
}

function TaskPreview({ row }) {
  const { answer } = row
  return (
    <section className="student-note">
      <h3>{row.title}</h3>
      <p>{row.instruction}</p>
      <p>💡 {row.hint}</p>
      <p><strong translate={answer.text ? 'no' : undefined}>✅ {answer.text ? answer.text.join(' / ') : Object.entries(answer.state).map(([key, value]) => `${key} = ${value}`).join(' · ')}</strong></p>
      <p>{row.why}</p>
    </section>
  )
}

function ClassGamePreview({ row }) {
  return (
    <ol className="class-game-key">
      {row.questions.map((question, i) => (
        <li key={i}>
          <strong>{question.text}</strong>
          <ul>{question.options.map((text, k) => <li key={k} className={k === question.answer ? 'right' : ''}>{k === question.answer ? '✅ ' : ''}{text}</li>)}</ul>
        </li>
      ))}
    </ol>
  )
}

const PREVIEWS = {
  topic: TopicPreview, note: NotePreview, pop: PopPreview, mission: MissionPreview, step: StepPreview, question: QuestionPreview, test_question: TestPreview,
  practice: PracticePreview, level: LevelPreview, summit: SummitPreview, lab: LabPreview, sim: LabPreview, lab_task: TaskPreview, sim_task: TaskPreview, class_game: ClassGamePreview,
}

// An item as students see it. Nothing here is saved, and it gives no XP.
export default function ContentPreview({ kind, row }) {
  const Preview = PREVIEWS[kind]
  return (
    <div className="content-preview">
      <ErrorCatcher key={JSON.stringify(row)}><Preview kind={kind} row={row} /></ErrorCatcher>
    </div>
  )
}
