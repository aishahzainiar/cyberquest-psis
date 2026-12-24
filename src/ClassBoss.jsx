import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { bossOf } from './bosses'
import { dueText } from './classThemes'
import { pictureUrl } from './noteArt'
import { subtopicOf, subtopicPath } from './syllabus'
import { fetchMyClasses } from './lib/classes'
import { healthLeft, saveBossLevel, useBoss } from './lib/boss'
import { timeTo } from './lib/myClass'
import { playSound } from './lib/sound'
import Avatar from './Avatar'
import BossFigure from './BossFigure'
import BossHealth from './BossHealth'
import './ManageClasses.css'
import './Student.css'
import './Boss.css'

const LEVELS = [['easy', 'Easy: 30 XP for each student'], ['normal', 'Normal: 60 XP for each student'], ['hard', 'Hard: 100 XP for each student'], ['off', 'No boss']]
const WAYS = [
  ['/student/class', '📖', 'Read notes', '50 XP for a chapter'],
  ['/student/labs', '🧪', 'Cyber Labs', '40 XP each'],
  ['/student/games', '🎮', 'Cyber Games', 'Up to 60 XP each'],
  ['/student/quiz-games', '🧩', 'Quiz Games', '10 to 20 XP a level'],
]
const SOURCES = { smart_notes: '📖 Notes', quiz: '🧠 Chapter Quiz', mission: '📂 Case Study', bonus: '🎮 Practice' }
const MOST_HEROES = 24

const HeroName = ({ hero }) => (hero.username ? <b translate="no">{hero.username}</b> : <b>Secret Hero</b>)

function Arena({ boss, isStudent }) {
  const who = bossOf(boss.week)
  const [hit, setHit] = useState(null) // the damage that has just arrived
  const [poked, setPoked] = useState(0)
  const before = useRef(boss.damage)

  // New damage from anybody in the class shakes the boss.
  useEffect(() => {
    const more = boss.damage - before.current
    before.current = boss.damage
    if (more <= 0) return undefined
    setHit({ more, at: Date.now() })
    playSound(boss.won_at ? 'win' : 'cannon')
    const timer = setTimeout(() => setHit(null), 1600)
    return () => clearTimeout(timer)
  }, [boss.damage, boss.won_at])

  return (
    <section className={`boss-arena ${boss.won_at ? 'won' : ''}`} style={{ '--boss': who.color }}>
      <button type="button" className="boss-poke" aria-label="Poke the boss" onClick={() => { setPoked(poked + 1); playSound('thud') }}>
        <span className={hit ? 'boss-hurt' : poked ? 'boss-shake' : ''} key={hit?.at ?? poked}>
          <BossFigure boss={who} beaten={boss.won_at}>
            {boss.won_at && <img className="boss-trophy" src={pictureUrl('🏆')} alt="" />}
          </BossFigure>
        </span>
        {hit && <b className="boss-damage" aria-hidden="true">−{hit.more}</b>}
      </button>
      <div className="boss-words">
        <span className="admin-eyebrow">BOSS OF THE WEEK</span>
        <h2>{who.name}</h2>
        <p>{who.about}</p>
        <p className="boss-says">{boss.won_at ? 'Nooo! Your class is too strong for me!' : who.says}</p>
        <BossHealth boss={boss} />
        {boss.won_at
          ? <p className="boss-result" role="status">🏆 Defeated on {dueText(boss.won_at)}! Every student of the class got 20 XP. The next boss comes on Monday.</p>
          : <p className="boss-time">{`⏳ It escapes in ${timeTo(boss.leaves_at)}.`} {`${healthLeft(boss)} XP more from the class will defeat it.`}</p>}
        {isStudent && <p className="boss-mine">⚔️ Your damage this week: <strong>{boss.my_damage}</strong></p>}
      </div>
    </section>
  )
}

function Fight({ boss, isStudent }) {
  const who = bossOf(boss.week)
  const heroes = boss.heroes.slice(0, MOST_HEROES)
  return (
    <>
      <Arena key={boss.week + boss.class_name} boss={boss} isStudent={isStudent} />

      {isStudent && !boss.won_at && (
        <section className="boss-box">
          <h2>How to attack</h2>
          <p>Every XP that you earn is one damage. All classmates fight together!</p>
          <div className="boss-ways">
            {WAYS.map(([to, picture, name, xp]) => (
              <Link key={to} to={to}><img src={pictureUrl(picture)} alt="" /><strong>{name}</strong><small>{xp}</small></Link>
            ))}
          </div>
        </section>
      )}

      <div className="boss-columns">
        <section className="boss-box">
          <h2>Heroes in the fight</h2>
          <p>{boss.heroes.length} of {boss.students} students have hit the boss this week.</p>
          <ul className="boss-heroes">
            {heroes.map((hero, i) => (
              <li key={i} className={hero.is_me ? 'me' : ''}><Avatar picture={hero.avatar} color={hero.avatar_color} outfit={hero.outfit} size={52} /><HeroName hero={hero} /></li>
            ))}
            {boss.heroes.length > MOST_HEROES && <li className="boss-more">+{boss.heroes.length - MOST_HEROES}</li>}
          </ul>
        </section>

        <section className="boss-box">
          <h2>Latest hits</h2>
          {boss.hits.length === 0 && <p>Nobody has hit the boss yet. Who will be the first?</p>}
          <ul className="boss-hits">
            {boss.hits.map((hit, i) => (
              <li key={i}>
                <Avatar picture={hit.avatar} color={hit.avatar_color} outfit={hit.outfit} size={36} />
                <span><HeroName hero={hit} /><small>{SOURCES[hit.source] ?? SOURCES.bonus} · {dueText(hit.at)}</small></span>
                <strong>−{hit.damage}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="boss-box boss-weak">
        <img src={pictureUrl('🛡️')} alt="" />
        <div><h2>Its weakness in real life</h2><p>{who.weak}</p></div>
        <Link className="class-btn" to={subtopicPath(who.code)}>📖 {who.code} {subtopicOf(who.code).name}</Link>
      </section>
    </>
  )
}

export default function ClassBoss() {
  const { profile } = useOutletContext()
  const isStudent = profile.role === 'student'
  const [classes, setClasses] = useState(null) // only lecturers and admins choose a class
  const [classId, setClassId] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)
  const { boss, error, reload } = useBoss(isStudent ? undefined : classId)

  useEffect(() => {
    if (isStudent) return undefined
    let mounted = true
    fetchMyClasses(profile).then((mine) => {
      if (!mounted) return
      if (mine.error) setProblem(mine.error.message)
      setClasses(mine.classes ?? [])
      setClassId(mine.classes?.[0]?.id ?? '')
    })
    return () => { mounted = false }
  }, [isStudent, profile])

  async function changeLevel(level) {
    setSaving(true)
    const { error: saveError } = await saveBossLevel(classId, level)
    setProblem(saveError)
    setSaving(false)
    reload()
  }

  const message = problem || error
  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{boss?.class_name ? `CLASS ${boss.class_name}` : `${profile.role.toUpperCase()} PORTAL`}</span>
          <h1>Class Boss ⚔️</h1>
          <p>{isStudent ? 'A new boss attacks every Monday. Earn XP together, defeat it before Sunday ends, and everybody gets 20 XP!' : 'A new boss attacks every Monday. The XP of the class is its damage. You do not need to start anything.'}</p>
        </div>
        {classes?.length > 0 && (
          <div className="boss-choices">
            <label>Class
              <select value={classId} onChange={(event) => { setProblem(''); setClassId(event.target.value) }}>
                {classes.map((item) => <option key={item.id} value={item.id} translate="no">{item.class_name}</option>)}
              </select>
            </label>
            {boss?.level && (
              <label>Boss strength
                <select value={boss.level} disabled={saving || Boolean(boss.won_at)} onChange={(event) => changeLevel(event.target.value)}>
                  {LEVELS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            )}
          </div>
        )}
      </header>

      {message && <div className="class-message error" role="alert">{message}</div>}
      {!message && !boss && (classes?.length === 0 ? <p>There are no active classes yet.</p> : <p>Looking for the boss...</p>)}
      {boss && !boss.class_name && <p>You have no open class now. Join one in My Dashboard.</p>}
      {boss?.class_name && !boss.health && (
        <p className="boss-box">{boss.open && boss.level === 'off' ? 'This class has no boss now. Peace in the cyber world! 🕊️' : 'This class is not open now, so no boss comes.'}</p>
      )}
      {boss?.health && (
        <>
          {boss.escaped && !boss.won_at && <p className="boss-escaped">💨 The boss of last week escaped. This time you can do it!</p>}
          <Fight boss={boss} isStudent={isStudent} />
        </>
      )}
      {boss?.class_name && (
        <section className="boss-box">
          <h2>Trophies of the class</h2>
          {boss.wins.length === 0
            ? <p>No boss was defeated yet. The first trophy is waiting!</p>
            : (
              <ul className="boss-trophies">
                {boss.wins.map(({ week, won_at: won }) => {
                  const who = bossOf(week)
                  return <li key={week}><BossFigure boss={who} beaten /><strong>{who.name}</strong><small>🏆 {dueText(won)}</small></li>
                })}
              </ul>
            )}
        </section>
      )}
    </>
  )
}
