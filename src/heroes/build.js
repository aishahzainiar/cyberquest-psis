import * as T from 'three'
import { ball, box, mat, part, tube } from '../scenes/models'

// The heroes in 3D, made from simple shapes. act(time, mood, age) moves one of them:
// mood is idle, wave, happy, no, think, talk or power, and age is the seconds since it started.
const SKIN = 0xffc53d
const LOOKS = {
  0: { suit: 0xe11d48, limb: 0x8f97c4, glow: 0xffd166, belt: 0xffd166, skin: 0xd7dbf5, mouth: 0x45e6a8 }, // BYTE, of the Test Zone
  1: { suit: 0x2f7df6, limb: 0x2f7df6, glow: 0xffd166, cape: 0xd61f4d, mask: 0xff3b6b, belt: 0xffd166 },
  2: { suit: 0x3a3650, limb: 0x2c2940, glow: 0xc084fc, belt: 0x8b5cf6 },
  3: { suit: 0x0e74c9, limb: 0x0e74c9, glow: 0x45d9ff, cape: 0xd61f4d, mask: 0xff3b6b, belt: 0x45e6a8 },
  4: { suit: 0x1f6fe0, limb: 0x1a5cc0, glow: 0x45e6a8, belt: 0xffd166 },
  5: { suit: 0xeef0ff, limb: 0xd7dbf5, glow: 0x67e8f9, belt: 0x8f97c4 },
}
const dome = (r, end) => new T.SphereGeometry(r, 28, 18, 0, Math.PI * 2, 0, end)
const cloth = (color) => mat(color, 0.08, { side: T.DoubleSide })

function starShape(points, big, small) {
  const shape = new T.Shape()
  for (let i = 0; i < points * 2; i += 1) {
    const [turn, r] = [(i / points) * Math.PI + Math.PI / 2, i % 2 ? small : big]
    if (i) shape.lineTo(Math.cos(turn) * r, Math.sin(turn) * r)
    else shape.moveTo(Math.cos(turn) * r, Math.sin(turn) * r)
  }
  return new T.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false })
}

function hair(head, long) {
  const gold = mat(0xf59f00, 0.05)
  part(head, dome(0.63, 1.5), gold, 0, 0.06, -0.06, -0.3)
  for (const [x, turn] of [[-0.22, 0.5], [0.04, 0.1], [0.27, -0.5]]) part(head, ball(0.2), gold, x, 0.47, 0.33, 0, 0, turn).scale.set(1.25, 0.65, 0.7)
  if (!long) return
  for (const side of [-1, 1]) part(head, new T.CapsuleGeometry(0.19, 0.5, 6, 14), gold, side * 0.52, -0.22, -0.1, 0, 0, side * 0.12)
  part(head, new T.CapsuleGeometry(0.4, 0.35, 6, 18), gold, 0, -0.2, -0.33)
}

// What only this hero has. Answers what a power does: (time, strength from 0 to 1).
const KITS = {
  0({ head, body, magic, look }) {
    // a robot: a dark screen as a face, ears with lights and an antenna
    part(head, new T.SphereGeometry(0.615, 32, 18, Math.PI * 0.14, Math.PI * 0.72, 1.02, 0.95), mat(0x1b1330, 0.05, { roughness: 0.2 }))
    for (const side of [-1, 1]) {
      part(head, tube(0.2, 0.2, 0.16), mat(look.suit), side * 0.62, 0, 0, 0, 0, Math.PI / 2)
      part(head, ball(0.1), mat(look.glow, 0.9), side * 0.72)
    }
    part(head, tube(0.035, 0.035, 0.34), mat(0x8f97c4), 0, 0.72)
    const light = part(head, ball(0.12), mat(0xff3b6b, 1), 0, 0.94)
    part(body, tube(0.17, 0.17, 0.06), mat(look.glow, 0.8), 0, 1.05, 0.42, Math.PI / 2)
    const gold = mat(look.glow, 0.7)
    const cup = new T.Group()
    cup.position.y = 3.05
    magic.add(cup)
    part(cup, tube(0.34, 0.16, 0.46), gold, 0, 0.22)
    part(cup, tube(0.05, 0.05, 0.22), gold, 0, -0.1)
    part(cup, tube(0.22, 0.26, 0.1), gold, 0, -0.24)
    for (const side of [-1, 1]) part(cup, new T.TorusGeometry(0.15, 0.04, 8, 20), gold, side * 0.36, 0.24)
    const stars = Array.from({ length: 6 }, (_, i) => part(magic, starShape(5, 0.17, 0.07), mat(i % 2 ? look.mouth : look.glow, 1.2)))
    return (time) => {
      cup.rotation.y = time * 2
      light.scale.setScalar(1 + Math.sin(time * 8) * 0.2)
      stars.forEach((star, i) => {
        const turn = time * 2.4 + (i / 6) * Math.PI * 2
        star.position.set(Math.cos(turn) * 1.4, 1.6 + Math.sin(turn * 2) * 0.35, Math.sin(turn) * 1.1)
        star.rotation.y = time * 4
      })
    }
  },
  1({ head, magic, look }) {
    hair(head, true)
    const star = part(magic, starShape(5, 0.42, 0.19), mat(look.glow, 1.3), 0, 3.25)
    const rays = Array.from({ length: 8 }, (_, i) => {
      const spin = new T.Group()
      spin.rotation.z = (i / 8) * Math.PI * 2
      magic.add(spin)
      spin.position.y = 3.25
      part(spin, box(0.05, 0.42, 0.05), mat(look.glow, 1.5), 0, 0.72)
      return spin
    })
    return (time) => { star.rotation.y = time * 3; rays.forEach((ray, i) => { ray.rotation.z = (i / 8) * Math.PI * 2 + time }) }
  },
  2({ head, body, magic, look }) {
    const dark = mat(look.suit)
    part(head, dome(0.645, 1.18), dark, 0, 0.02, 0, 0.12)
    part(head, new T.SphereGeometry(0.645, 28, 18, 0, Math.PI * 2, 1.72, 1.4), dark)
    part(head, new T.SphereGeometry(0.64, 28, 18, Math.PI * 0.87, Math.PI * 1.26, 1, 1), dark)
    part(head, new T.TorusGeometry(0.62, 0.05, 8, 32), mat(look.glow, 0.5), 0, 0.25, 0, Math.PI / 2 + 0.12)
    for (const x of [-0.1, 0.12]) part(head, box(0.12, 0.42, 0.04), mat(look.glow, 0.4), x, 0.08, -0.68, 0.35, 0, x * 2)
    const sword = new T.Group()
    sword.rotation.z = 0.7
    sword.position.set(0, 1.05, -0.5)
    body.add(sword)
    part(sword, box(0.13, 1.5, 0.08), mat(0x15121f))
    part(sword, tube(0.16, 0.16, 0.06), mat(0xffd166, 0.3), 0, 0.78)
    part(sword, tube(0.07, 0.07, 0.42), mat(look.glow, 0.2), 0, 1.02)
    const stars = [0, 1, 2].map(() => part(magic, starShape(4, 0.34, 0.1), mat(look.glow, 1.1)))
    return (time) => stars.forEach((star, i) => {
      const turn = time * 4 + (i / 3) * Math.PI * 2
      star.position.set(Math.cos(turn) * 1.35, 1.5 + Math.sin(turn * 0.5) * 0.4, Math.sin(turn) * 1.1)
      star.rotation.z = time * 12
    })
  },
  3({ head, magic, look }) {
    hair(head, false)
    const clear = { transparent: true, side: T.DoubleSide, depthWrite: false }
    const shell = part(magic, new T.SphereGeometry(1.62, 28, 18), mat(look.glow, 0.7, { ...clear, opacity: 0.16 }), 0, 1.35)
    const wire = part(magic, new T.IcosahedronGeometry(1.65, 2), mat(look.glow, 1, { ...clear, wireframe: true, opacity: 0.4 }), 0, 1.35)
    return (time) => { wire.rotation.y = time; shell.scale.setScalar(1 + Math.sin(time * 6) * 0.02) }
  },
  4({ head, hand, magic, look }) {
    const hat = mat(look.suit)
    part(head, tube(0.95, 1, 0.07, 36), hat, 0, 0.3, 0, -0.12)
    part(head, new T.ConeGeometry(0.6, 1, 28), hat, 0, 0.8, -0.05, -0.12)
    part(head, new T.ConeGeometry(0.22, 0.5, 16), hat, 0.12, 1.3, -0.12, -0.3, 0, -0.75)
    part(head, new T.TorusGeometry(0.58, 0.07, 8, 32), mat(0xffd166, 0.4), 0, 0.39, 0, Math.PI / 2 - 0.12)
    part(head, starShape(5, 0.18, 0.08), mat(0xffd166, 0.7), 0, 0.68, 0.44, -0.45)
    part(hand, tube(0.055, 0.065, 2.3), mat(0x9a5b2b), 0, 0.25, 0.12)
    const orb = part(hand, ball(0.24), mat(look.glow, 1), 0, 1.5, 0.12)
    const sparks = Array.from({ length: 9 }, (_, i) => part(magic, starShape(4, 0.17, 0.06), mat(i % 2 ? look.glow : 0xffd166, 1.3)))
    return (time, strength) => {
      orb.scale.setScalar(1 + strength * (0.35 + Math.sin(time * 9) * 0.15))
      sparks.forEach((spark, i) => {
        const part = (time * 0.45 + i / 9) % 1
        const turn = part * Math.PI * 4 + i
        spark.position.set(Math.cos(turn) * (1.45 - part * 0.6), part * 3.1, Math.sin(turn) * (1.2 - part * 0.5))
        spark.rotation.z = time * 5
      })
    }
  },
  5({ head, body, magic, look }) {
    part(head, new T.SphereGeometry(0.78, 32, 22), mat(0xbfe9ff, 0.12, { transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false }), 0, 0.02)
    part(head, new T.TorusGeometry(0.72, 0.12, 12, 36), mat(look.suit), 0, 0, 0.2)
    part(head, dome(0.6, 1.35), mat(0x5b3416), 0, 0.05, -0.05, -0.35)
    for (const side of [-1, 1]) part(head, tube(0.17, 0.17, 0.12), mat(0xff7a45, 0.2), side * 0.84, 0, 0.05, 0, 0, Math.PI / 2)
    part(body, box(0.95, 1, 0.42), mat(0xb8bfe6), 0, 0.95, -0.55)
    part(body, box(0.52, 0.32, 0.08), mat(0xb8bfe6), 0, 0.92, 0.5)
    for (const [x, color] of [[-0.13, 0xff3b5c], [0.13, 0x38bdf8]]) part(body, ball(0.07), mat(color, 0.9), x, 0.92, 0.56)
    const planets = [[0.27, 0xffb347, 1.5], [0.17, look.glow, 1.25], [0.13, 0xff8fc7, 1.7]].map(([r, color, far], i) => {
      const planet = part(magic, ball(r), mat(color, 0.5))
      if (!i) part(planet, new T.TorusGeometry(0.42, 0.04, 6, 30), mat(0xffe7b8, 0.6), 0, 0, 0, 1.2)
      return { planet, far, i }
    })
    return (time) => planets.forEach(({ planet, far, i }) => {
      const turn = time * (1.7 + i * 0.5) + i * 2.1
      planet.position.set(Math.cos(turn) * far, 1.7 + Math.sin(turn * 0.8 + i) * 0.7, Math.sin(turn) * 1.1)
    })
  },
}

const wave = (time, speed, size) => Math.sin(time * speed) * size

export function buildHero(number) {
  const look = LOOKS[number]
  const group = new T.Group()
  const body = new T.Group()
  const magic = new T.Group()
  group.add(body, magic)
  const suit = mat(look.suit)
  const limb = mat(look.limb)
  const skin = mat(look.skin ?? SKIN, 0.2)
  const glove = number === 1 || number === 3 ? mat(look.cape) : number === 4 ? skin : mat(look.belt)

  for (const side of [-1, 1]) {
    part(body, new T.CapsuleGeometry(0.17, 0.2, 6, 14), limb, side * 0.22, 0.3)
    part(body, ball(0.21), glove, side * 0.23, 0.13, 0.07).scale.y = 0.65
  }
  part(body, new T.CapsuleGeometry(0.42, 0.36, 8, 24), suit, 0, 0.95)
  if (number === 4) part(body, tube(0.4, 0.68, 0.85, 28), suit, 0, 0.55) // the robe
  part(body, new T.TorusGeometry(number === 4 ? 0.5 : 0.43, 0.06, 8, 30), mat(look.belt, 0.25), 0, 0.74, 0, Math.PI / 2)
  let cape = null
  if (look.cape) {
    part(body, starShape(5, 0.2, 0.09), mat(look.belt, 0.6), 0, 1.06, 0.4)
    cape = new T.Group()
    cape.position.set(0, 1.42, -0.32)
    body.add(cape)
    part(cape, new T.CylinderGeometry(0.42, 0.85, 1.25, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), cloth(look.cape), 0, -0.6, 0.1)
    part(body, new T.TorusGeometry(0.33, 0.08, 8, 24), mat(look.cape), 0, 1.38, 0, Math.PI / 2)
  }

  const arms = [-1, 1].map((side) => {
    const arm = new T.Group()
    arm.position.set(side * 0.46, 1.27, 0.02)
    body.add(arm)
    part(arm, new T.CapsuleGeometry(0.125, 0.4, 5, 14), limb, 0, -0.27)
    const hand = new T.Group()
    hand.position.y = -0.6
    arm.add(hand)
    part(hand, ball(0.17), glove)
    return { arm, hand, side }
  })

  const head = new T.Group()
  head.position.y = 1.98
  body.add(head)
  part(head, ball(0.6), skin)
  if (look.mask) part(head, new T.SphereGeometry(0.625, 32, 12, Math.PI * 0.13, Math.PI * 0.74, 1.22, 0.5), mat(look.mask, 0.1))
  const eyes = [-1, 1].map((side) => {
    const eye = new T.Group()
    eye.position.set(side * 0.2, 0.07, 0.575)
    head.add(eye)
    part(eye, ball(0.115), mat(0xffffff, 0.35)).scale.z = 0.5
    const dot = part(eye, ball(0.062), mat(0x1b1330), 0, 0, 0.05)
    return { eye, dot }
  })
  const mouth = number === 2 ? null : part(head, new T.TorusGeometry(0.13, 0.032, 8, 20, Math.PI), mat(look.mouth ?? 0x7a2b12, look.mouth ? 1 : undefined), 0, -0.16, 0.555, -0.25, 0, Math.PI)
  const power = KITS[number]({ head, body, hand: arms[1].hand, magic, look })

  const bits = Array.from({ length: 12 }, (_, i) => part(group, starShape(5, 0.12, 0.05), mat([look.glow, 0xff8fc7, 0x45e6a8][i % 3], 1)))
  let strength = 0

  function act(time, mood, age, { calm, gap = 0, pointer }) {
    const beat = Math.min(1, age * 5)
    const live = calm ? 0 : 1
    // [left arm, right arm]: 0 hangs down, 3 points up
    let up = [0.28 + wave(time, 2, 0.05) * live, 0.28 + wave(time + 1, 2, 0.05) * live]
    let forward = [0, number === 4 ? -0.35 : 0]
    let [lift, spin, tilt, nod, shake] = [0, 0, wave(time, 1.3, 0.05) * live, 0, 0]
    if (mood === 'wave') { up[0] = 2.55 + wave(time, 11, 0.35) * live; tilt = 0.12 }
    if (mood === 'happy') {
      up = [2.6 + wave(time, 12, 0.2) * live, 2.6 - wave(time, 12, 0.2) * live]
      lift = Math.abs(Math.sin(age * 6)) * 0.42 * live
      spin = calm ? 0 : Math.min(1, age / 0.9) * Math.PI * 2
    }
    if (mood === 'no') { shake = Math.sin(age * 13) * 0.45 * live; up = [0.8, 0.8] }
    if (mood === 'think') { forward = [-2.15, forward[1]]; up[0] = -0.42; tilt = 0.16 }
    if (mood === 'talk') { nod = wave(time, 7, 0.06) * live; up = [0.7 + wave(time, 3.4, 0.3) * live, 0.55 + wave(time + 2, 2.9, 0.25) * live] }
    if (mood === 'power') { up = [2.45, 2.45]; lift = (number === 5 ? 0.55 : 0.25) * beat + wave(time, 3, 0.06) * live; forward = [0, 0] }
    if (number === 5 && mood === 'idle') lift = 0.08 + wave(time, 1.6, 0.07) * live

    const ease = calm ? 1 : Math.min(1, gap * 11)
    arms.forEach(({ arm, side }, i) => {
      arm.rotation.z += (side * up[i] - arm.rotation.z) * ease
      arm.rotation.x += (forward[i] - arm.rotation.x) * ease
    })
    if (number === 4) arms[1].hand.rotation.z = -arms[1].arm.rotation.z // the staff stays upright
    body.position.y += (lift - body.position.y) * (calm ? 1 : Math.min(1, gap * 16))
    body.scale.y = 1 + wave(time, 2.4, 0.012) * live
    body.rotation.y = spin
    head.rotation.set(nod - pointer.y * -0.22, pointer.x * 0.5 + shake, tilt)
    if (cape) cape.rotation.x = 0.12 + (wave(time, 2.1, 0.06) + (mood === 'happy' || mood === 'power' ? 0.4 + wave(time, 9, 0.12) : 0)) * live
    const blink = calm || time % 3.7 > 0.13 ? 1 : 0.1
    for (const { eye, dot } of eyes) {
      eye.scale.y = blink
      dot.position.set(pointer.x * 0.045, pointer.y * -0.04, 0.05)
    }
    if (mouth) mouth.scale.setScalar(mood === 'talk' ? 1 + wave(time, 17, 0.4) * live : mood === 'happy' || mood === 'power' ? 1.35 : mood === 'no' ? 0.7 : 1)

    strength += ((mood === 'power' ? 1 : 0) - strength) * (calm ? 1 : Math.min(1, gap * 7))
    magic.scale.setScalar(Math.max(0.001, strength))
    magic.visible = strength > 0.02
    power(calm ? 1 : time, strength)
    bits.forEach((bit, i) => {
      const part = age / 1.1
      bit.visible = !calm && mood === 'happy' && part < 1
      const turn = (i / bits.length) * Math.PI * 2
      bit.position.set(Math.cos(turn) * part * 1.9, 1.5 + Math.sin(turn) * part * 1.7, 0.4)
      bit.scale.setScalar(Math.max(0.01, 1.3 - part))
      bit.rotation.z = age * 6
    })
  }
  return { group, act }
}
