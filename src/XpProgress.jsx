// Total XP, how many badges are unlocked, and how far the next badge is.
export default function XpProgress({ total, badges }) {
  const unlocked = badges.filter((badge) => badge.unlockedAt).length
  const next = badges.find((badge) => !badge.unlockedAt && badge.xp_requirement > total)
  const percent = next ? (total / next.xp_requirement) * 100 : (unlocked / (badges.length || 1)) * 100

  return (
    <section className="student-progress">
      <div className="progress-row">
        <span>Badges unlocked: {unlocked} of {badges.length}</span>
        <strong>⭐ {total} XP</strong>
      </div>
      <div className="progress-track"><span style={{ width: `${percent}%` }}></span></div>
      {next && (
        <p className="next-badge">
          Next badge: <strong>{next.icon} {next.badge_name}</strong> at {next.xp_requirement} XP. Only {next.xp_requirement - total} XP to go!
        </p>
      )}
    </section>
  )
}
