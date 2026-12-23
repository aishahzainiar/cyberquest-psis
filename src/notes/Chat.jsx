import { useEffect, useRef, useState } from 'react'
import { topicCard } from '../topicCards'
import { Body, Picture } from './parts'

export default function Chat({ cards, onSee, topicNumber }) {
  const [asked, setAsked] = useState([])
  const log = useRef(null)
  const newest = useRef(null)
  const hero = topicCard(topicNumber)?.hero ?? { name: 'BYTE', role: 'The Robot', picture: '🤖' }
  const left = cards.filter(({ index }) => !asked.includes(index))

  // The new question goes to the top of the chat, so its answer can be read from the start.
  useEffect(() => { if (newest.current) log.current.scrollTop = newest.current.offsetTop - 12 }, [asked.length])

  function ask(index) {
    setAsked([...asked, index])
    onSee(index)
  }

  return (
    <div className="nf-chat">
      <header><Picture of={hero.picture} /><div><strong>{hero.name}</strong><small>🟢 Online now</small></div></header>
      <div className="nf-chat-log" ref={log} role="log" tabIndex={0} aria-label="Chat">
        <p className="nf-msg">Hi! Ask me anything about this topic. 👇</p>
        {asked.map((index, place) => (
          <div key={index} ref={place === asked.length - 1 ? newest : null}>
            <p className="nf-msg nf-me">{cards[index].title}?</p>
            <div className="nf-msg nf-answer">
              <span className="nf-typing" aria-hidden="true"><i></i><i></i><i></i></span>
              <div><strong className="nf-msg-title"><Picture of={cards[index].picture} />{cards[index].title}</strong><Body text={cards[index].body} /></div>
            </div>
          </div>
        ))}
      </div>
      <footer>
        {left.length > 0
          ? left.map(({ index, title, picture }) => <button type="button" key={index} onClick={() => ask(index)}><Picture of={picture} />{title}</button>)
          : <p>✅ You asked everything. Great chat!</p>}
      </footer>
    </div>
  )
}
