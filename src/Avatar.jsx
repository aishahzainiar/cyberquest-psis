import { HERO_ITEMS } from './heroItems'
import { pictureUrl } from './noteArt'
import './Profile.css'
import './Avatar.css'

// A user's round profile picture, with the things from the Hero Shop. Accounts without a picture get BYTE the robot.
export default function Avatar({ picture, color, size = 44, outfit }) {
  const face = (
    <span className={`avatar ${color ?? 'purple'}`} style={{ width: size, height: size }}>
      <img src={(picture && pictureUrl(picture)) || pictureUrl('🤖')} alt="" />
    </span>
  )
  const worn = (slot) => HERO_ITEMS[slot][outfit?.[slot]]
  const hat = worn('hat')
  const pet = worn('pet')
  if (!hat && !pet && !worn('cape') && !worn('frame')) return face

  // Room for the things around the picture, so they cover no text.
  const side = worn('cape') ? size * 0.2 : pet || worn('frame') ? size * 0.1 : 0
  const margin = `${hat ? size * 0.32 : 0}px ${side}px ${worn('cape') ? size * 0.12 : 0}px`
  return (
    <span className="hero-look" style={{ width: size, height: size, margin }}>
      {worn('cape') && <span className={`hero-cape cape-${outfit.cape}`}></span>}
      {worn('frame') && <span className={`hero-frame frame-${outfit.frame}`}></span>}
      {face}
      {hat && <img className="hero-hat" src={pictureUrl(hat.picture)} alt="" style={{ width: `${hat.box[0]}%`, top: `${hat.box[1]}%`, rotate: `${hat.box[2]}deg` }} />}
      {pet && <img className="hero-pet" src={pictureUrl(pet.picture)} alt="" />}
    </span>
  )
}
