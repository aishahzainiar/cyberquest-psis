import { useState } from 'react'
import { byStudent, codebookRows, dataRows, describeNumbers, downloadCsv, inPhase, LIKERT, numberOf } from './lib/survey'

const show = (value, unit) => (value === null ? '–' : `${value.toFixed(unit ? 0 : 2)}${unit}`)

function Numbers({ question, students }) {
  const unit = question.kind === 'choice' ? '%' : ''
  const of = (phase) => describeNumbers(students.map((student) => numberOf(question, student[phase]?.answers)).filter((x) => x !== null))
  const both = students.map((student) => [numberOf(question, student.pre?.answers), numberOf(question, student.post?.answers)]).filter(([a, b]) => a !== null && b !== null)
  const change = describeNumbers(both.map(([a, b]) => b - a))
  return (
    <>
      {['pre', 'post'].map((phase) => {
        const { n, mean, sd } = of(phase)
        return <td key={phase}>{inPhase(question, phase) ? <><strong>{show(mean, unit)}</strong><small>{!unit && sd !== null && <>SD {sd.toFixed(2)} · </>}n = {n}</small></> : '–'}</td>
      })}
      <td><strong className={change.mean > 0 ? 'survey-up' : change.mean < 0 ? 'survey-down' : ''}>{change.mean > 0 && '+'}{show(change.mean, unit)}</strong><small>n = {change.n}</small></td>
    </>
  )
}

// How many students chose each answer.
function Shares({ question, students }) {
  const count = (phase, value) => students.filter((student) => student[phase]?.answers[question.id] === value).length
  const texts = question.kind === 'likert' ? LIKERT : question.options
  return (
    <details className="survey-shares">
      <summary>All answers</summary>
      <table>
        <thead><tr><th>Answer</th><th>Pre</th><th>Post</th></tr></thead>
        <tbody>{texts.map((text, i) => (
          <tr key={i}><td>{question.correct === i + 1 && '✅ '}{i + 1}. <span translate={question.kind === 'likert' ? undefined : 'no'}>{text}</span></td><td>{count('pre', i + 1)}</td><td>{count('post', i + 1)}</td></tr>
        ))}</tbody>
      </table>
    </details>
  )
}

export default function SurveyResults({ chapter, questions: all, responses }) {
  const [onlyFresh, setOnlyFresh] = useState(false)
  const questions = all.filter((question) => question.is_active || question.answered)
  const everybody = byStudent(responses)
  const late = everybody.filter((student) => student.late).length
  const students = onlyFresh ? everybody.filter((student) => !student.late) : everybody
  const has = (phase) => students.filter((student) => student[phase]).length
  const texts = questions.filter((question) => question.kind === 'text')

  if (everybody.length === 0) return <p className="class-empty">Nobody has answered this survey yet.</p>
  return (
    <>
      <p className="survey-counts" role="status">
        <span>Pre: <strong>{has('pre')}</strong></span><span>Post: <strong>{has('post')}</strong></span><span>Both: <strong>{students.filter((student) => student.pre && student.post).length}</strong></span>
      </p>
      {late > 0 && (
        <label className="class-check survey-fresh">
          <input type="checkbox" checked={onlyFresh} onChange={() => setOnlyFresh(!onlyFresh)} />
          Leave out {late} student{late === 1 ? '' : 's'} who had started the chapter before the pre-survey
        </label>
      )}
      <div className="class-actions survey-files">
        <button type="button" className="class-btn primary" onClick={() => downloadCsv(`survey-chapter-${chapter}.csv`, dataRows(questions, students))}>⬇ Download Answers (CSV)</button>
        <button type="button" className="class-btn" onClick={() => downloadCsv(`survey-chapter-${chapter}-codebook.csv`, codebookRows(questions))}>⬇ Download Codebook</button>
      </div>
      <div className="class-table-wrap">
        <table className="class-table survey-table">
          <thead><tr><th>Question</th><th>Pre</th><th>Post</th><th>Difference</th></tr></thead>
          <tbody>
            {questions.map((question, i) => question.kind !== 'text' && (
              <tr key={question.id}>
                <td><strong translate="no">Q{i + 1}. {question.question}</strong><Shares question={question} students={students} /></td>
                {question.kind === 'choice' && !question.correct ? <td colSpan={3}>See all answers</td> : <Numbers question={question} students={students} />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="class-hint survey-note">Agree scale: the mean of 1 to 5. Knowledge questions: how many students were right. Difference: only students who answered both surveys.</p>
      {texts.map((question) => (
        <details className="survey-texts" key={question.id}>
          <summary translate="no">Q{questions.indexOf(question) + 1}. {question.question}</summary>
          <ul>{students.flatMap((student) => ['pre', 'post'].filter((phase) => student[phase]?.answers[question.id]).map((phase) => (
            <li key={student.code + phase}><small>{student.code} · {phase === 'pre' ? 'Pre' : 'Post'}</small><span translate="no">{student[phase].answers[question.id]}</span></li>
          )))}</ul>
        </details>
      ))}
    </>
  )
}
