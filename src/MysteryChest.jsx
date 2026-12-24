import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { HERO_ITEMS } from './heroItems'
import { openChest, useGifts } from './lib/gifts'
import { playSound } from './lib/sound'
import { pictureUrl } from './noteArt'
import Avatar from './Avatar'
import './ManageClasses.css'
import './HeroShop.css'
import './Gifts.css'

const reasonOf = ({ reason, number }) => (reason === 'chapter' ? `Chapter ${number} completed` : `${number}-day streak`)
const itemOf = (prize) => HERO_ITEMS[prize.slot]?.[prize.item]?.name ?? 'Hero item'
const wait = (ms) => new Promise((done) => { setTimeout(done, ms) })

export default function MysteryChest() {
  const { profile } = useAuth()
  const { gifts, error, reload } = useGifts()
  const [shaking, setShaking] = useState(null) // the id of the chest that opens now
  const [prize, setPrize] = useState(null)
  const [failed, setFailed] = useState('')
  const closed = gifts?.chests.filter((chest) => !chest.opened_at) ?? []
  const opened = gifts?.chests.filter((chest) => chest.opened_at) ?? []

  async function open(chest) {
    setShaking(chest.id)
    setPrize(null)
    setFailed('')
    playSound('spin')
    const [{ data, error: openError }] = await Promise.all([openChest(chest.id), wait(1300)])
    if (openError) setFailed(openError)
    else {
      setPrize(data)
      playSound('win')
    }
    await reload()
    setShaking(null)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">HERO ZONE</span>
          <h1>Mystery Chest 🎁</h1>
          <p>Every chest hides coins or something for your hero. What will you get?</p>
        </div>
      </header>
      {(error || failed) && <div className="class-message error" role="alert">{error || failed}</div>}
      {!gifts && !error && <p>Looking for your chests...</p>}

      {prize && (
        <section className="prize" role="status">
          {prize.coins
            ? <img className="prize-coins" src={pictureUrl('🪙')} alt="" />
            : <div className="prize-hero"><Avatar picture={profile.avatar} color={profile.avatar_color} size={110} outfit={{ [prize.slot]: prize.item }} /></div>}
          <div>
            <small>YOU GOT</small>
            <h2>{prize.coins ? `${prize.coins} coins` : itemOf(prize)}</h2>
            <Link className="class-btn primary" to="/student/shop">{prize.coins ? 'Go to the Hero Shop →' : 'Wear it in the Hero Shop →'}</Link>
          </div>
        </section>
      )}

      {gifts && (
        <>
          {closed.length > 0 && (
            <ul className="chests">
              {closed.map((chest) => (
                <li key={chest.id}>
                  <button type="button" disabled={shaking !== null} className={shaking === chest.id ? 'shaking' : ''} onClick={() => open(chest)}>
                    <img src={pictureUrl('🎁')} alt="" />
                    <strong>{reasonOf(chest)}</strong>
                    <span>{shaking === chest.id ? 'Opening...' : 'Tap to open'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {closed.length === 0 && <p className="class-empty">{gifts.staff ? 'Only students get chests.' : 'You have no closed chest now. Here is how to get one!'}</p>}

          <section className="shop-earn chest-how">
            <h2>How to get a chest</h2>
            <ul>
              <li>📚 Complete a chapter: one chest for each chapter.</li>
              <li>🔥 <Link to="/student/daily">Daily Missions</Link> 7 days in a row: one chest every 7 days.</li>
              <li>🎁 A chest hides 40 to 120 coins, or a free item from the Hero Shop.</li>
            </ul>
          </section>

          {opened.length > 0 && (
            <>
              <h2 className="admin-section-title">Opened chests</h2>
              <ul className="chest-list">
                {opened.map((chest) => (
                  <li key={chest.id}><span>{reasonOf(chest)}</span><strong>{chest.prize.coins ? `${chest.prize.coins} coins` : itemOf(chest.prize)}</strong></li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  )
}
