import { countOf, optionsOf } from './lib/reports'
import { inPhase } from './lib/survey'
import { Pairs, Section } from './ReportCharts'

const number = (value) => (value === null ? '–' : Number(value).toFixed(2))
const percent = (value) => (value === null ? '–' : `${Math.round(value)}%`)
const PHASES = [['pre', 'Pre'], ['post', 'Post']]

function Chapter({ chapter, least }) {
  const { questions } = chapter
  const hidden = PHASES.some(([phase]) => chapter[phase] > 0 && chapter[phase] < least)
  const known = questions.filter((question) => question.pre || question.post)
  const scale = known.filter((question) => question.kind === 'likert')
  const right = known.filter((question) => question.kind === 'choice' && question.correct)
  const rows = (list) => list.map((question) => ({ name: `Q${question.number}. ${question.question}`, own: true, values: [question.pre?.mean ?? null, question.post?.mean ?? null] }))
  const showOf = (question) => (question.kind === 'likert' ? number : percent)
  const most = (list) => list.filter((question) => question.change).sort((a, b) => b.change.mean - a.change.mean)[0]
  const best = [most(scale), most(right)].filter((question) => question?.change.mean > 0)

  return (
    <Section icon="📋" title={`Pre-survey and post-survey · Chapter ${chapter.topic}`}>
      <p className="survey-counts">
        <span>Pre: <strong>{chapter.pre}</strong></span><span>Post: <strong>{chapter.post}</strong></span><span>Both: <strong>{chapter.both}</strong></span>
      </p>
      {chapter.late > 0 && <p className="class-hint">{`${chapter.late} student(s) had started the chapter before the pre-survey.`}</p>}
      {hidden && <p className="class-hint">{`A result is shown after ${least} students have answered, so that nobody can be recognised.`}</p>}
      {(scale.length > 0 || right.length > 0) && (
        <div className="report-charts">
          {scale.length > 0 && <Pairs title="Agree scale: mean from 1 to 5" names={['Pre', 'Post']} max={5} show={number} rows={rows(scale)} />}
          {right.length > 0 && <Pairs title="Knowledge: students with the right answer" names={['Pre', 'Post']} show={percent} rows={rows(right)} />}
        </div>
      )}
      {best.length > 0 && (
        <div className="report-findings">
          <h3>What the numbers say</h3>
          <ul>{best.map((question) => (
            <li key={question.id}><span>{question.kind === 'likert' ? 'Biggest increase on the agree scale:' : 'Biggest increase in knowledge:'}</span> <strong translate="no">{`Q${question.number}. ${question.question}`}</strong> <span>(+{showOf(question)(question.change.mean)})</span></li>
          ))}</ul>
        </div>
      )}
      {known.length > 0 && (
        <>
          <div className="class-table-wrap">
            <table className="class-table report-survey">
              <thead><tr><th>Question</th><th>Pre</th><th>Post</th><th>Difference</th><th>All answers</th></tr></thead>
              <tbody>
                {known.map((question) => (
                  <tr key={question.id}>
                    <td translate="no"><strong>Q{question.number}. {question.question}</strong></td>
                    {PHASES.map(([phase]) => (
                      <td key={phase}>
                        {!inPhase(question, phase) || !question[phase] ? '–' : (
                          <><strong>{showOf(question)(question[phase].mean)}</strong><small>{question.kind === 'likert' && question[phase].sd !== null && <>SD {number(question[phase].sd)} · </>}n = {question[phase].n}</small></>
                        )}
                      </td>
                    ))}
                    <td>{question.change ? <><strong>{question.change.mean > 0 && '+'}{showOf(question)(question.change.mean)}</strong><small>n = {question.change.n}</small></> : '–'}</td>
                    <td>
                      <table>
                        <thead><tr><td /><th>Pre</th><th>Post</th></tr></thead>
                        <tbody>{optionsOf(question).map((text, i) => (
                          <tr key={i}><td translate="no">{question.correct === i + 1 && '✅ '}{text}</td>{PHASES.map(([phase]) => <td key={phase}>{question[phase] ? countOf(question, phase, i + 1) : '–'}</td>)}</tr>
                        ))}</tbody>
                      </table>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="class-hint">Agree scale: the mean of 1 to 5. Knowledge questions: how many students were right. Difference: only students who answered both surveys.</p>
        </>
      )}
    </Section>
  )
}

// The surveys as numbers of the group. The answers of one student are only on the page Research Surveys of the admin.
export default function SurveyReport({ surveys }) {
  if (surveys.error) return <div className="class-message error" role="alert">{surveys.error}</div>
  const { chapters, least } = surveys.data
  const answered = chapters.filter((chapter) => chapter.pre || chapter.post)
  if (answered.length === 0) return <Section icon="📋" title="Pre-survey and post-survey"><p>Nobody has answered a survey yet.</p></Section>
  return answered.map((chapter) => <Chapter key={chapter.topic} chapter={chapter} least={least} />)
}
