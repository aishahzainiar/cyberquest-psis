import { setSky, useSky } from './lib/sky'
import { setSound, useSound } from './lib/sound'

function Switch({ on, onChange, children }) {
  return (
    <button type="button" className="side-switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>{children}</span><i aria-hidden="true"></i>
    </button>
  )
}

// The sound and the moving background, at the bottom of the menu.
export default function SideSwitches() {
  return (
    <div className="side-switches">
      <Switch on={useSound()} onChange={setSound}>🔊 Sound</Switch>
      <Switch on={useSky()} onChange={setSky}>✨ Moving background</Switch>
    </div>
  )
}
