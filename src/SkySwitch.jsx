import { setSky, useSky } from './lib/sky'

export default function SkySwitch() {
  const on = useSky()
  return (
    <button type="button" className="sky-switch" role="switch" aria-checked={on} onClick={() => setSky(!on)}>
      <span>✨ Moving background</span><i aria-hidden="true"></i>
    </button>
  )
}
