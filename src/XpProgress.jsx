// Total XP and how far it is to the next badge.
export default function XpProgress({ total, badges }) {
  const next = badges.find((badge) => !badge.unlockedAt)
  const percent = next ? Math.min(100, Math.round((total / next.xp_requirement) * 100)) : 100

  return (
    <section className="student-progress">
      <div className="progress-row">
        <span>
          {next
            ? `Next badge: ${next.icon} ${next.badge_name} · ${Math.max(0, next.xp_requirement - total)} XP to go`
            : badges.length > 0 ? 'You have unlocked every badge!' : 'Your XP'}
        </span>
        <strong>⭐ {total} XP</strong>
      </div>
      <div className="progress-track"><span style={{ width: `${percent}%` }}></span></div>
    </section>
  )
}
