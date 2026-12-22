// Total XP and how many badges are unlocked.
export default function XpProgress({ total, badges }) {
  const unlocked = badges.filter((badge) => badge.unlockedAt).length

  return (
    <section className="student-progress">
      <div className="progress-row">
        <span>Badges unlocked: {unlocked} of {badges.length}</span>
        <strong>⭐ {total} XP</strong>
      </div>
      <div className="progress-track"><span style={{ width: `${badges.length ? (unlocked / badges.length) * 100 : 0}%` }}></span></div>
    </section>
  )
}
