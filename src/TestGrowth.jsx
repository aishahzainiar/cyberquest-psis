import { Pairs } from './ReportCharts'
import './Reports.css'

const percent = ({ score, max }) => (max ? Math.round((score / max) * 100) : 0)

// The pre-test next to the post-test of one person: the whole test, and every chapter.
// someone: a lecturer reads about somebody else.
export default function TestGrowth({ pre, post, someone }) {
  const change = post.percent - pre.percent
  const chapters = Object.keys(post.parts ?? {}).filter((number) => pre.parts?.[number])
  return (
    <section className="test-growth" aria-label="Before and after">
      <h2>{someone ? `Pre-Test to Post-Test: ${change > 0 ? '+' : ''}${change} points` : change > 0 ? `🚀 You went up by ${change} points!` : change === 0 ? '⚖️ The same score as before' : `💪 ${-change} points lower than before`}</h2>
      <Pairs title="Before and after" names={['Pre-Test', 'Post-Test']} rows={[
        { name: 'The whole test', values: [pre.percent, post.percent] },
        ...chapters.map((number) => ({ name: `Chapter ${number}`, values: [percent(pre.parts[number]), percent(post.parts[number])] })),
      ]} />
    </section>
  )
}
