import { pictureUrl } from './noteArt'
import { topicCard } from './topicCards'

// The coloured top of a topic card, with the hero of that topic.
export default function TopicArt({ number }) {
  const card = topicCard(number)
  return (
    <div className={`topic-art ${card?.color ?? 'purple'}`}>
      <span className="topic-number">{String(number).padStart(2, '0')}</span>
      {card && <img className="topic-hero" src={pictureUrl(card.hero.picture)} alt="" />}
      <span className="topic-icon">{card?.icon ?? '📘'}</span>
      {card && <span className="topic-hero-name">with {card.hero.name}</span>}
    </div>
  )
}
