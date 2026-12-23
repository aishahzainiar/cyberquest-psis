import { useEffect, useRef } from 'react'
import { t } from '../lang'
import { pictureUrl } from '../noteArt'
import { colorOf, isCalm } from './formats'

// The text of a card. "• Label: details" lines become a list. The whole text is translated first,
// because its Malay is saved as one text.
export function Body({ text }) {
  return (
    <div className="nf-body">
      {t(text).split(/\r?\n/).map((line, index) => {
        const [, dot, label, rest] = line.match(/^(•\s*)?([^:]{1,40}:(?=\s))?(.*)$/)
        return (
          <p key={index} className={dot ? 'nf-dot' : undefined} translate="no">
            {dot && label ? <><b translate="no">{label}</b><span translate="no">{rest}</span></> : line.replace(/^•\s*/, '')}
          </p>
        )
      })}
    </div>
  )
}

export function Picture({ of, className }) {
  return <img className={className} src={pictureUrl(of)} alt="" draggable="false" />
}

// The reading panel beside a wheel, a tower and so on.
export function Panel({ card, children }) {
  const box = useRef(null)
  useEffect(() => {
    if (card) box.current.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'auto' : 'smooth' })
  }, [card?.index]) // eslint-disable-line react-hooks/exhaustive-deps -- cards are new objects on every render

  return (
    <div className="nf-panel" ref={box} aria-live="polite" style={colorOf(card?.index ?? 0)}>
      {card
        ? <div key={card.index} className="nf-panel-in"><h3><Picture of={card.picture} />{card.title}</h3><Body text={card.body} /></div>
        : <p className="nf-empty">{children}</p>}
    </div>
  )
}
