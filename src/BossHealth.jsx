import { healthLeft } from './lib/boss'

export default function BossHealth({ boss }) {
  const left = healthLeft(boss)
  const percent = (left / boss.health) * 100
  return (
    <div className="boss-health">
      <div className="progress-row"><span>❤️ Boss health</span><strong>{left} of {boss.health}</strong></div>
      <div className={`boss-bar ${percent <= 25 ? 'low' : ''}`} role="progressbar" aria-label="Boss health" aria-valuemin={0} aria-valuemax={boss.health} aria-valuenow={left}>
        <span style={{ width: `${percent}%` }}></span>
      </div>
    </div>
  )
}
