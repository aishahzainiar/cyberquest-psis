import { useEffect, useRef, useState } from 'react'
import { Body } from './parts'

const command = (title) => title.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim().replace(/[^\p{L}\p{N}]+/gu, '-')

export default function Terminal({ cards, onSee }) {
  const [ran, setRan] = useState([])
  const log = useRef(null)
  const newest = useRef(null)
  useEffect(() => { if (newest.current) log.current.scrollTop = newest.current.offsetTop - 12 }, [ran.length])

  function run(index) {
    setRan([...ran.filter((item) => item !== index), index])
    onSee(index)
  }

  return (
    <div className="nf-terminal">
      <header aria-hidden="true"><i></i><i></i><i></i><span translate="no">hero@cyberquest</span></header>
      <div className="nf-terminal-log" ref={log} role="log" tabIndex={0} aria-label="Terminal">
        <p className="nf-ok">Access granted. Welcome, hero.</p>
        {ran.map((index, place) => (
          <div key={index} ref={place === ran.length - 1 ? newest : null}>
            <p className="nf-command" translate="no">$ open {command(cards[index].title)}</p>
            <div className="nf-output"><h3>{cards[index].title}</h3><Body text={cards[index].body} /></div>
          </div>
        ))}
        <p className="nf-command" aria-hidden="true" translate="no">$ <span className="nf-cursor">▍</span></p>
      </div>
      <footer>
        {cards.map(({ index, title }) => (
          <button type="button" key={index} className={ran.includes(index) ? 'ran' : ''} aria-label={title} onClick={() => run(index)}><span translate="no">▶ open {command(title)}</span></button>
        ))}
      </footer>
    </div>
  )
}
