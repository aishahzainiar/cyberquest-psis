import { useState } from 'react'
import { pictureUrl } from './noteArt'
import { playSound } from './lib/sound'
import './HeroTest.css'

// The mini game on the main page. Visitors play it without an account.
const TRICKS = [
  { picture: '🏦', from: 'Your Bank', text: 'Your account closes TODAY! Tap here and type your password.', why: 'A real bank never asks for your password. The hurry is part of the trick.' },
  { picture: '🎁', from: 'Lucky Draw', text: 'You won a new phone! Pay RM5 for delivery to get it.', why: 'You cannot win a contest that you did not enter.' },
  { picture: '💬', from: 'New number', text: 'Hi, it is me! I lost my phone. Can you send me the code that you just got?', why: 'That code opens your account. Never share it, and call your friend first.' },
  { picture: '📶', from: 'Free_Airport_WiFi', text: 'Log in with your email password to use the free Wi-Fi.', why: 'Free Wi-Fi does not need your email password. A fake network can steal it.' },
]
const SAFE = [
  { picture: '📱', from: 'Phone settings', text: 'A system update is ready. Install it tonight?', why: 'Updates in your own settings are good. They close holes that attackers use.' },
  { picture: '🔐', from: 'Your school app', text: 'You turned on two-step login. Well done!', why: 'You did this yourself, and the message asks for nothing.' },
]

const shuffle = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item)
const newRounds = () => shuffle([
  ...shuffle(TRICKS).slice(0, 2).map((item) => ({ ...item, trick: true })),
  ...shuffle(SAFE).slice(0, 1).map((item) => ({ ...item, trick: false })),
])

const ENDINGS = [
  ['Phantom got away!', 'Every hero trains first. Try again!'],
  ['You landed a hit!', 'You have started well. Now train with the heroes.'],
  ['So close, hero!', 'Only one more hit. The heroes can teach you the rest.'],
  ['PHANTOM IS DOWN!', 'Perfect! The Cyber Multiverse is looking for heroes like you.'],
]

export default function HeroTest() {
  const [rounds, setRounds] = useState(newRounds)
  const [index, setIndex] = useState(0)
  const [hits, setHits] = useState(0)
  const [right, setRight] = useState(null) // the last answer, until the next message
  const round = rounds[index]

  function answer(trick) {
    const good = trick === round.trick
    setRight(good)
    playSound(good ? 'right' : 'wrong')
    if (good) setHits(hits + 1)
  }

  function next() {
    if (index === rounds.length - 1 && hits > 0) playSound('win')
    setRight(null)
    setIndex(index + 1)
  }

  function again() {
    setRounds(newRounds())
    setIndex(0)
    setHits(0)
  }

  return (
    <section className="hero-test" id="hero-test" aria-label="Hero test">
      <header>
        <span className="eyebrow">⚡ 30-SECOND HERO TEST</span>
        <h2>Can you beat <span>Phantom?</span></h2>
        <p>He hides tricks in messages. Spot them before he gets in!</p>
      </header>

      <div className="fight">
        <div className={`fighter byte ${right === false ? 'hurt' : ''}`}>
          <img src={pictureUrl('🤖')} alt="" />
          <strong>BYTE + YOU</strong>
          {right === false && <b className="burst" aria-hidden="true">OUCH!</b>}
        </div>

        <div className={`fight-card ${right === null ? '' : right ? 'right' : 'wrong'}`} key={round ? index : 'end'} aria-live="polite">
          {round ? (
            <>
              <small>Message {index + 1} of {rounds.length}</small>
              <div className="fight-message">
                <img src={pictureUrl(round.picture)} alt="" />
                <div><strong>{round.from}</strong><p>{round.text}</p></div>
              </div>
              {right === null ? (
                <div className="fight-actions">
                  <button type="button" className="trick" onClick={() => answer(true)}>🛑 It is a trick!</button>
                  <button type="button" className="safe" onClick={() => answer(false)}>✅ It is safe</button>
                </div>
              ) : (
                <>
                  <p className="fight-why"><strong>{right ? 'Direct hit!' : 'Phantom fooled you!'}</strong> {round.why}</p>
                  <div className="fight-actions"><button type="button" className="primary-btn" autoFocus onClick={next}>{index === rounds.length - 1 ? 'See My Result →' : 'Next Message →'}</button></div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="fight-stars" aria-label={`${hits} of ${rounds.length} hits`} role="img">{rounds.map((_, i) => <span key={i} className={i < hits ? 'on' : ''}>⭐</span>)}</div>
              <h3>{ENDINGS[hits][0]}</h3>
              <p>{ENDINGS[hits][1]}</p>
              <div className="fight-actions">
                <button type="button" className="primary-btn" onClick={() => document.getElementById('topics')?.scrollIntoView({ behavior: 'smooth' })}>Train with the Heroes →</button>
                <button type="button" className="secondary-btn" onClick={again}>Fight Again</button>
              </div>
            </>
          )}
        </div>

        <div className={`fighter phantom ${right ? 'hurt' : ''} ${hits === rounds.length ? 'down' : ''}`}>
          <img src={pictureUrl('🦹')} alt="" />
          <strong>PHANTOM</strong>
          <span className="fight-power" role="img" aria-label={`Power of Phantom: ${rounds.length - hits} of ${rounds.length}`}>{rounds.map((_, i) => <i key={i} className={i < rounds.length - hits ? 'on' : ''}></i>)}</span>
          {right && <b className="burst" aria-hidden="true">POW!</b>}
        </div>
      </div>
    </section>
  )
}
