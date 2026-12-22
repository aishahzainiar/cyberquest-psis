import { pictureUrl } from './noteArt'
import './Profile.css'

// A user's round profile picture. Accounts without one get BYTE the robot.
export default function Avatar({ picture, color, size = 44 }) {
  return (
    <span className={`avatar ${color ?? 'purple'}`} style={{ width: size, height: size }}>
      <img src={(picture && pictureUrl(picture)) || pictureUrl('🤖')} alt="" />
    </span>
  )
}
