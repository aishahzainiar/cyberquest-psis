import { useSyncExternalStore } from 'react'
import { makeSound } from './soundBox'

// The sounds: on, unless somebody switched them off on this device.
const KEY = 'cyberquest-sound'
const listeners = new Set()
let on = true
try { on = localStorage.getItem(KEY) !== 'off' } catch { /* the choice lasts until the page is closed */ }

let ctx = null
let out = null
let woken = 0
const played = {} // name: the last time

// Browsers allow sound only after the first click or key.
function wake() {
  if (!on) return
  if (!ctx) {
    const Context = window.AudioContext ?? window.webkitAudioContext
    if (!Context) return
    ctx = new Context()
    out = ctx.createGain()
    out.gain.value = 0.55
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  }
  if (ctx.state !== 'running') {
    woken = performance.now()
    ctx.resume().catch(() => {})
  }
}

// name: see soundBox.js. after: seconds to wait.
export function playSound(name, after = 0) {
  const now = performance.now()
  if (!on || !ctx || document.hidden || now - played[name] < 60) return
  if (ctx.state !== 'running' && now - woken > 1000) return
  played[name] = now
  played.last = now
  makeSound(ctx, out, name, ctx.currentTime + after)
}

export function setSound(next) {
  on = next
  try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* see above */ }
  listeners.forEach((listener) => listener())
  if (on) {
    wake()
    playSound('right')
  } else {
    ctx?.close().catch(() => {}) // also stops what is playing now
    ctx = null
  }
}

export const useSound = () => useSyncExternalStore((listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}, () => on)

// A soft tap for every button and link, unless the click already made its own sound.
export function startSounds() {
  window.addEventListener('click', wake, true)
  window.addEventListener('keydown', wake, true)
  window.addEventListener('click', (event) => {
    if (event.target.closest?.('button, a[href], summary, [role=button]') && !(performance.now() - played.last < 60)) playSound('tap')
  })
}
