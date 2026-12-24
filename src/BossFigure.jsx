import { pictureUrl } from './noteArt'

// The boss with the thing that it carries.
export default function BossFigure({ boss, beaten, children }) {
  return (
    <div className={`boss-figure ${beaten ? 'beaten' : ''}`} style={{ '--boss': boss.color }}>
      <span className="boss-ring" aria-hidden="true"></span>
      <img className="boss-body" src={pictureUrl(boss.picture)} alt="" />
      <img className="boss-item" src={pictureUrl(boss.item)} alt="" />
      {children}
    </div>
  )
}
