import * as T from 'three'
import { COLORS, glow, mesh } from './space'

// The five bosses, made from simple shapes. Every one has the same angry face on another body.
const LOOKS = {
  shadow: { body: 0x4c2a8c, light: 0xc084fc },
  virus: { body: 0x1f9d4d, light: 0xb6ff5c },
  robot: { body: 0x4a5a86, light: 0xff5c7a },
  thief: { body: 0x9a5316, light: 0xffd166 },
  dragon: { body: 0xb3203f, light: 0xffa13d },
}

const BODIES = {
  shadow(body, skin, light) {
    mesh(body, new T.SphereGeometry(1.25, 36, 24), skin, 0, 0.35)
    const tail = mesh(body, new T.ConeGeometry(1.22, 2, 28, 1, true), skin, 0, -0.75)
    tail.rotation.x = Math.PI
    for (const side of [-1, 1]) mesh(body, new T.ConeGeometry(0.28, 0.9, 14), light, side * 0.75, 1.5).rotation.z = -side * 0.35
  },
  virus(body, skin, light) {
    mesh(body, new T.IcosahedronGeometry(1.3, 2), skin)
    for (let i = 0; i < 26; i += 1) {
      const way = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - (2 * (i + 0.5)) / 26), i * 2.4)
      if (way.z > 0.72) continue // the face stays free
      const spike = mesh(body, new T.CylinderGeometry(0.05, 0.1, 0.55, 8), skin, ...way.clone().multiplyScalar(1.5).toArray())
      spike.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way)
      mesh(spike, new T.SphereGeometry(0.16, 12, 10), light, 0, 0.33)
    }
  },
  robot(body, skin, light) {
    mesh(body, new T.BoxGeometry(2.3, 1.75, 1.7), skin, 0, 0.35)
    mesh(body, new T.BoxGeometry(1.7, 0.8, 1.2), skin, 0, -1.05)
    for (const side of [-1, 1]) {
      mesh(body, new T.CylinderGeometry(0.34, 0.34, 0.34, 20), light, side * 1.3, 0.4).rotation.z = Math.PI / 2
      mesh(body, new T.CylinderGeometry(0.05, 0.05, 0.7, 8), skin, side * 0.6, 1.55)
      mesh(body, new T.SphereGeometry(0.17, 14, 10), light, side * 0.6, 1.95)
    }
  },
  thief(body, skin, light) {
    mesh(body, new T.SphereGeometry(1.2, 36, 24), skin, 0, 0.3).scale.set(1, 1.05, 0.95)
    mesh(body, new T.CapsuleGeometry(0.75, 0.6, 8, 22), skin, 0, -1.05)
    mesh(body, new T.CylinderGeometry(1.3, 1.35, 0.14, 32), glow(0x2a1a12, 0.1), 0, 1.05)
    mesh(body, new T.CylinderGeometry(0.75, 0.85, 0.9, 28), glow(0x2a1a12, 0.1), 0, 1.5)
    mesh(body, new T.TorusGeometry(0.42, 0.11, 10, 24), light, 1.12, -1.1, 0.7)
    mesh(body, new T.BoxGeometry(0.14, 0.8, 0.14), light, 1.12, -1.85, 0.7)
    mesh(body, new T.BoxGeometry(0.4, 0.13, 0.14), light, 1.27, -2.1, 0.7)
  },
  dragon(body, skin, light) {
    mesh(body, new T.SphereGeometry(1.2, 36, 24), skin, 0, 0.35)
    mesh(body, new T.SphereGeometry(1.05, 30, 20), skin, 0, -1).scale.set(1.05, 0.9, 0.9)
    mesh(body, new T.SphereGeometry(0.7, 26, 18), light, 0, -0.95, 0.5)
    for (const side of [-1, 1]) {
      mesh(body, new T.ConeGeometry(0.22, 0.95, 12), light, side * 0.6, 1.6).rotation.z = -side * 0.4
      const wing = mesh(body, new T.CircleGeometry(1.5, 5, 0, Math.PI), glow(0xff5c4a, 0.4, { side: T.DoubleSide }), side * 1.75, 0.1, -0.6)
      wing.rotation.z = -side * 0.6
      wing.name = 'wing'
      wing.userData.side = side
    }
  },
}

export function buildBoss(kind) {
  const look = LOOKS[kind] ?? LOOKS.virus
  const group = new T.Group()
  const body = new T.Group()
  group.add(body)
  const skin = glow(look.body, 0.35)
  const light = glow(look.light, 0.9)
  BODIES[kind in BODIES ? kind : 'virus'](body, skin, light)
  const front = kind === 'robot' ? 0.9 : 1.12
  const eyes = [-1, 1].map((side) => {
    const eye = mesh(body, new T.SphereGeometry(0.3, 20, 14), glow(0xffffff, 0.7), side * 0.45, 0.5, front - 0.06)
    eye.scale.z = 0.5
    const dot = mesh(eye, new T.SphereGeometry(0.14, 14, 10), glow(0x1a0610, 0), 0, 0, 0.22)
    mesh(body, new T.BoxGeometry(0.62, 0.15, 0.16), light, side * 0.47, 0.86, front + 0.06).rotation.z = side * 0.42
    return dot
  })
  const mouth = mesh(body, new T.BoxGeometry(0.95, 0.3, 0.12), glow(0x1a0610, 0), 0, -0.1, front + (kind === 'robot' ? 0 : 0.04))
  for (const x of [-0.32, -0.11, 0.11, 0.32]) mesh(mouth, new T.ConeGeometry(0.09, 0.18, 6), glow(0xffffff, 0.6), x, 0.05, 0.07).rotation.x = Math.PI

  // anger is 1 while the boss attacks, and hurt is 1 when it was hit.
  function act(time, anger, hurt) {
    body.position.y = Math.sin(time * 1.8) * 0.16
    body.rotation.set(hurt * -0.5, Math.sin(time * 1.1) * 0.16 + hurt * time * 9, Math.sin(time * 2.3) * 0.05)
    mouth.scale.y = 1 + anger * 1.3 + Math.sin(time * 5) * 0.12
    eyes.forEach((dot) => { dot.position.x = -0.07 + Math.sin(time * 0.8) * 0.04 })
    body.traverse((object) => { if (object.name === 'wing') object.rotation.y = object.userData.side * Math.sin(time * 5) * 0.5 })
  }
  return { group, act, color: look.light, colors: [look.light, look.body, ...COLORS.slice(0, 1)] }
}
