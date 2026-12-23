// Every sound of the site is made here by the browser, so there are no sound files.
// tone: { f: start pitch, to: end pitch, at: seconds from now, long: seconds, type, loud }
// hiss: the same with filtered noise, for wind, blasts and paper.

function tone(ctx, out, { f, to = f, at = 0, long = 0.15, type = 'sine', loud = 0.3 }, now) {
  const start = now + at
  const wave = ctx.createOscillator()
  const level = ctx.createGain()
  wave.type = type
  wave.frequency.setValueAtTime(f, start)
  wave.frequency.exponentialRampToValueAtTime(to, start + long)
  level.gain.setValueAtTime(0.0001, start)
  level.gain.exponentialRampToValueAtTime(loud, start + 0.008)
  level.gain.exponentialRampToValueAtTime(0.0001, start + long)
  wave.connect(level).connect(out)
  wave.start(start)
  wave.stop(start + long + 0.02)
}

const noises = new WeakMap()
function noiseOf(ctx) {
  if (!noises.has(ctx)) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
    noises.set(ctx, buffer)
  }
  return noises.get(ctx)
}

function hiss(ctx, out, { f, to = f, at = 0, long = 0.3, type = 'lowpass', loud = 0.3, rise = 0.01 }, now) {
  const start = now + at
  const noise = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const level = ctx.createGain()
  noise.buffer = noiseOf(ctx)
  noise.loop = true
  filter.type = type
  filter.frequency.setValueAtTime(f, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + long)
  level.gain.setValueAtTime(0.0001, start)
  level.gain.exponentialRampToValueAtTime(loud, start + rise)
  level.gain.exponentialRampToValueAtTime(0.0001, start + long)
  noise.connect(filter).connect(level).connect(out)
  noise.start(start)
  noise.stop(start + long + 0.02)
}

const tune = (notes, gap, more) => notes.map((f, i) => ({ f, at: i * gap, long: 0.22, type: 'triangle', loud: 0.3, ...more }))

// [tones, hisses]
const SOUNDS = {
  tap: [[{ f: 620, to: 880, long: 0.08, loud: 0.26 }]],
  page: [[], [{ f: 900, to: 3800, long: 0.24, type: 'bandpass', loud: 1, rise: 0.05 }]],
  open: [[{ f: 440, to: 880, long: 0.18, type: 'triangle', loud: 0.4 }]],
  right: [tune([659, 784, 1047], 0.085)],
  wrong: [[{ f: 300, to: 235, long: 0.17, type: 'triangle', loud: 0.3 }, { f: 235, to: 165, at: 0.15, long: 0.26, type: 'triangle', loud: 0.3 }]],
  win: [[...tune([523, 659, 784, 1047], 0.12, { long: 0.26 }), ...[523, 784, 1047, 1319].map((f) => ({ f, at: 0.5, long: 0.95, type: 'triangle', loud: 0.15 }))]],
  coin: [[{ f: 988, long: 0.09, type: 'square', loud: 0.17 }, { f: 1319, at: 0.08, long: 0.4, type: 'square', loud: 0.17 }]],
  badge: [[...tune([784, 988, 1175, 1568, 1976], 0.09, { long: 0.45, loud: 0.2 }), { f: 392, at: 0.45, long: 0.8, type: 'triangle', loud: 0.2 }]],
  inbox: [[{ f: 1175, long: 0.35, loud: 0.22 }, { f: 1568, at: 0.13, long: 0.5, loud: 0.22 }]],
  start: [tune([392, 523, 784], 0.1, { type: 'square', loud: 0.18 })],
  tick: [[{ f: 1000, long: 0.08, type: 'square', loud: 0.3 }]],
  spin: [Array.from({ length: 16 }, (_, i) => ({ f: 900 - i * 18, at: 2 * (i / 16) ** 1.7, long: 0.05, type: 'square', loud: 0.16 }))],
  laser: [[{ f: 1700, to: 190, long: 0.2, type: 'sawtooth', loud: 0.17 }], [{ f: 1600, to: 90, at: 0.1, long: 0.5, loud: 0.7 }]],
  pop: [[{ f: 380, to: 980, long: 0.14, loud: 0.45 }]],
  drop: [[{ f: 520, to: 190, long: 0.22, type: 'triangle', loud: 0.7 }]],
  thud: [[{ f: 150, to: 55, long: 0.28, loud: 0.9 }], [{ f: 700, to: 150, long: 0.09, loud: 0.5 }]],
  shield: [[{ f: 330, to: 990, long: 0.32, loud: 0.38 }, { f: 1320, at: 0.16, long: 0.4, loud: 0.2 }]],
  cannon: [[{ f: 170, to: 42, long: 0.32, loud: 1 }], [{ f: 1300, to: 90, long: 0.4, loud: 0.9 }]],
  rocket: [[{ f: 60, to: 210, long: 2.2, type: 'sawtooth', loud: 0.14 }], [{ f: 260, to: 1800, long: 2.6, loud: 1, rise: 0.5 }]],
  alarm: [[620, 470, 620, 470].map((f, i) => ({ f, at: i * 0.14, long: 0.15, type: 'square', loud: 0.14 }))],
  warn: [[{ f: 520, long: 0.13, type: 'triangle', loud: 0.22 }, { f: 520, at: 0.17, long: 0.16, type: 'triangle', loud: 0.22 }]],
}

export const SOUND_NAMES = Object.keys(SOUNDS)

export function makeSound(ctx, out, name, now) {
  const [tones, hisses = []] = SOUNDS[name]
  tones.forEach((one) => tone(ctx, out, one, now))
  hisses.forEach((one) => hiss(ctx, out, one, now))
}
