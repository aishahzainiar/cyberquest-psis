import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { HERO_ITEMS, SLOTS } from './heroItems'
import { ask } from './lang'
import { lecturerSpace } from './lib/rpc'
import { playSound } from './lib/sound'
import { pictureUrl } from './noteArt'
import Avatar from './Avatar'
import ProfileTabs from './ProfileTabs'
import './ManageClasses.css'
import './HeroShop.css'

const call = (name, values) => lecturerSpace(name, values, 'supabase/hero_shop.sql')
const Coin = () => <img className="coin" src={pictureUrl('🪙')} alt="coins" />

export default function HeroShop() {
  const { profile, refreshProfile } = useAuth()
  const [shop, setShop] = useState(null)
  const [slot, setSlot] = useState('hat')
  const [trying, setTrying] = useState(null) // the item that the hero tries on now
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let mounted = true
    call('hero_shop').then(({ data, error }) => {
      if (!mounted) return
      setShop(data)
      if (error) setMessage({ type: 'error', text: error })
    })
    return () => { mounted = false }
  }, [])

  const items = shop?.items.filter((item) => HERO_ITEMS[item.slot]?.[item.id]) ?? []
  const outfit = shop?.outfit ?? {}
  const look = trying ? { ...outfit, [trying.slot]: trying.id } : outfit
  const item = trying && items.find(({ id, slot: place }) => id === trying.id && place === trying.slot)
  const name = item && HERO_ITEMS[item.slot][item.id].name
  const worn = item && outfit[item.slot] === item.id
  const locked = item && !item.owned && item.needs_boss && shop.boss_wins === 0
  const missing = item && !item.owned ? item.price - shop.coins : 0

  async function run(rpc, values, text, sound) {
    setBusy(true)
    const { data, error } = await call(rpc, values)
    if (error) setMessage({ type: 'error', text: error })
    else {
      setShop(data)
      setMessage({ type: 'success', text })
      playSound(sound)
      refreshProfile() // the menu shows the new look too
    }
    setBusy(false)
  }

  function buy() {
    if (ask(`Buy ${name} for ${item.price} coins?`)) run('buy_hero_item', { p_item: item.id }, `${name} is yours! Looking good, Cyber Hero!`, 'badge')
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">MY ACCOUNT</span>
          <h1>Hero Shop 🛒</h1>
          <p>{shop?.staff ? 'Students buy these things with coins. You can wear everything for free.' : 'Every XP is also one coin. Your XP and badges stay when you buy something!'}</p>
        </div>
      </header>
      <ProfileTabs />
      {message && <div className={`class-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.text}</div>}
      {!shop && !message && <p>Opening the shop...</p>}

      {shop && (
        <div className="shop">
          <section className="shop-stage">
            {!shop.staff && <p className="shop-coins"><Coin /><strong>{shop.coins}</strong> coins</p>}
            <div className="shop-hero"><Avatar picture={profile.avatar} color={profile.avatar_color} size={150} outfit={look} /></div>
            <div className="shop-choice">
              <h2 translate="no">{profile.username || profile.full_name}</h2>
              {!item && <p>Tap something to try it on.</p>}
              {item && (
                <>
                  <p><strong>{name}</strong>{!item.owned && <span className="shop-price"><Coin />{item.price}</span>}</p>
                  {locked && <p className="shop-need">🔒 Defeat a <Link to="/student/boss">Class Boss</Link> to unlock it.</p>}
                  {!locked && missing > 0 && <p className="shop-need">You need {missing} more coins.</p>}
                  <div className="shop-buttons">
                    {!item.owned && <button type="button" className="class-btn primary" disabled={busy || locked || missing > 0} onClick={buy}>Buy</button>}
                    {item.owned && !worn && <button type="button" className="class-btn primary" disabled={busy} onClick={() => run('wear_hero_item', { p_slot: item.slot, p_item: item.id }, 'Your hero has a new look!', 'right')}>Wear</button>}
                    {worn && <button type="button" className="class-btn" disabled={busy} onClick={() => { setTrying(null); run('wear_hero_item', { p_slot: item.slot, p_item: null }, 'Taken off.', 'tap') }}>Take off</button>}
                    {!worn && <button type="button" className="class-btn" onClick={() => setTrying(null)}>Put back</button>}
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="shop-shelves">
            <nav className="shop-slots" aria-label="Kinds of items">
              {SLOTS.map(([id, text]) => <button key={id} type="button" className="class-btn" aria-pressed={slot === id} onClick={() => setSlot(id)}>{text}</button>)}
            </nav>
            <ul className="shop-items">
              {items.filter((one) => one.slot === slot).map((one) => {
                const on = outfit[one.slot] === one.id
                return (
                  <li key={one.id}>
                    <button type="button" aria-pressed={trying?.id === one.id && trying.slot === one.slot} className={one.owned ? 'owned' : ''} onClick={() => { setTrying({ slot: one.slot, id: one.id }); setMessage(null); playSound('pop') }}>
                      <span className="shop-try"><Avatar picture={profile.avatar} color={profile.avatar_color} size={76} outfit={{ [one.slot]: one.id }} /></span>
                      <strong>{HERO_ITEMS[one.slot][one.id].name}</strong>
                      {on ? <small className="on">✓ Wearing</small>
                        : one.owned ? <small>{shop.staff ? 'Free for staff' : '✓ Yours'}</small>
                          : <small className="shop-price">{one.needs_boss && shop.boss_wins === 0 && '🔒 '}<Coin />{one.price}</small>}
                    </button>
                  </li>
                )
              })}
            </ul>
            {!shop.staff && (
              <section className="shop-earn">
                <h2>How to earn coins</h2>
                <ul>
                  <li>⭐ 1 XP = 1 coin, for everything that you learn and play.</li>
                  <li>⚔️ A defeated <Link to="/student/boss">Class Boss</Link> gives 50 coins.</li>
                  <li>🎯 <Link to="/student/daily">Daily Missions</Link> give up to 50 coins every day.</li>
                  <li>🎁 A <Link to="/student/chests">Mystery Chest</Link> hides coins or a free item.</li>
                  <li>🏆 Buying does not change your XP, badges or place on the leaderboard.</li>
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  )
}
