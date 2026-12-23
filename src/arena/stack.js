import * as T from 'three'
import { COLORS, floor, forget, glow, mesh } from './space'
import { playSound } from '../lib/sound'

const HIGH = 1.25 // of one part

// Parts are put on each other in order. style 'rocket' starts when it is right, 'base' is a tower with a light.
// state: { order: [ids], solved, wrong }
export default function stack(space, level, { style }) {
  const { scene, camera, drag, calm } = space
  const rocket = style === 'rocket'
  const count = level.items.length
  floor(space, 6.5, rocket ? 0x33206b : 0x173a5e)
  const build = new T.Group()
  scene.add(build)

  if (rocket) {
    // The launch tower
    const steel = glow(0xf0479b, 0.35)
    for (const [x, z] of [[-2.6, -0.9], [-2.6, 0.3]]) mesh(space.backdrop, new T.BoxGeometry(0.16, count * HIGH + 2.2, 0.16), steel, x, (count * HIGH + 2.2) / 2, z)
    for (let i = 0; i <= count + 1; i += 1) mesh(space.backdrop, new T.BoxGeometry(0.14, 0.14, 1.3), steel, -2.6, i * HIGH + 0.4, -0.3)
    mesh(space.backdrop, new T.CylinderGeometry(1.7, 2, 0.4, 32), glow(0x4b3b8f, 0.3), 0, 0.2)
  } else {
    // The crane
    const steel = glow(0xf5b52e, 0.45)
    mesh(space.backdrop, new T.BoxGeometry(0.3, count * HIGH + 4, 0.3), steel, -3.6, (count * HIGH + 4) / 2, -1.4)
    mesh(space.backdrop, new T.BoxGeometry(5.8, 0.25, 0.25), steel, -1.3, count * HIGH + 3.7, -1.4)
  }

  const window3d = new T.BoxGeometry(0.34, 0.4, 0.06)
  function makePart(id) {
    const color = COLORS[level.items.findIndex((item) => item.id === id) % 4]
    const part = new T.Group()
    part.userData.id = id
    if (rocket) {
      mesh(part, new T.CylinderGeometry(1.02, 1.02, HIGH * 0.94, 32), glow(color, 0.3), 0, HIGH / 2)
      mesh(part, new T.TorusGeometry(1.03, 0.06, 8, 40), glow(0xffffff, 0.5), 0, HIGH * 0.97).rotation.x = Math.PI / 2
      mesh(part, new T.TorusGeometry(0.26, 0.07, 8, 24), glow(0xffffff, 0.6), 0.92, HIGH / 2, 0.45).rotation.y = 1.1
    } else {
      mesh(part, new T.BoxGeometry(2.5, HIGH * 0.94, 1.9), glow(color, 0.25), 0, HIGH / 2)
      mesh(part, new T.BoxGeometry(2.7, 0.1, 2.1), glow(0xffffff, 0.35), 0, HIGH * 0.97)
      for (const x of [-0.85, 0.85]) mesh(part, window3d.clone(), glow(0xffe08a, 1), x, HIGH / 2, 0.96)
    }
    part.position.y = calm ? 0 : count * HIGH + 6
    build.add(part)
    return part
  }

  const top = new T.Group()
  build.add(top)
  if (rocket) {
    mesh(top, new T.ConeGeometry(1.02, 1.6, 32), glow(0xffffff, 0.25), 0, 0.8)
    for (let i = 0; i < 4; i += 1) {
      const fin = mesh(build, new T.BoxGeometry(0.12, 1.2, 0.9), glow(0xff4d6d, 0.5), Math.sin((i * Math.PI) / 2) * 1.35, 0.5, Math.cos((i * Math.PI) / 2) * 1.35)
      fin.rotation.y = (i * Math.PI) / 2
    }
  } else {
    mesh(top, new T.CylinderGeometry(0.06, 0.06, 1.6, 10), glow(0xffffff, 0.5), 0, 0.8)
    mesh(top, new T.SphereGeometry(0.24, 18, 12), glow(0x45e6a8, 1.8), 0, 1.7)
  }
  const fire = mesh(build, new T.ConeGeometry(0.75, 2.6, 24), glow(0xffa62b, 1.6, { transparent: true, opacity: 0.9 }), 0, -1.2)
  fire.rotation.x = Math.PI
  fire.visible = false

  const parts = new Map()
  let state = { order: [] }
  let shake = 0
  let lift = 0
  return {
    update(next) {
      for (const [id, part] of parts) if (!next.order.includes(id)) { forget(part); parts.delete(id) }
      for (const id of next.order) if (!parts.has(id)) parts.set(id, makePart(id))
      if (next.wrong && !state.wrong) shake = 1
      if (next.solved && !state.solved) space.celebrate(new T.Vector3(0, count * HIGH * 0.6, 1))
      if (!next.solved) lift = 0
      state = next
    },
    command() {},
    fit(aspect) {
      const tall = count * HIGH + 2.4
      camera.fov = 42
      const half = Math.tan(T.MathUtils.degToRad(21))
      const away = Math.max((tall * 0.62) / half, 3.4 / (half * aspect)) + 1.5
      camera.position.set(0, tall * 0.62, away)
      camera.lookAt(0, tall * 0.46, 0)
    },
    frame(time, gap, ease) {
      scene.rotation.y = Math.max(-0.8, Math.min(0.8, drag.x * 0.004))
      shake = Math.max(0, shake - gap)
      build.rotation.z = calm ? 0 : Math.sin(shake * 30) * shake * 0.09
      state.order.forEach((id, i) => {
        const part = parts.get(id)
        const goal = i * HIGH + (rocket ? 0.42 : 0.02)
        const before = part.position.y
        part.position.y = calm ? goal : before > goal ? Math.max(goal, before - Math.max(gap * 13, (before - goal) * 0.06)) : before + (goal - before) * ease
        if (before > goal + 0.2 && part.position.y <= goal + 0.01) {
          space.burst(new T.Vector3(0, goal, 1), 0xd9ccff, 10, 2.5)
          playSound('thud')
        }
      })
      const full = state.order.length === count
      top.visible = full
      top.position.y = count * HIGH + (rocket ? 0.42 : 0.02)
      if (state.solved && rocket) {
        if (lift === 0) playSound('rocket')
        lift += gap
        fire.visible = true
        fire.scale.y = calm ? 1 : 0.8 + Math.sin(time * 30) * 0.25
        if (!calm) build.position.y = Math.min(24, lift ** 2.4 * 1.1)
      } else {
        fire.visible = false
        build.position.y = 0
      }
    },
    anchors: () => level.items.map(({ id }) => {
      const part = parts.get(id)
      return { id, off: !part || (state.solved && rocket), at: scene.localToWorld(new T.Vector3(0, (part?.position.y ?? 0) + HIGH / 2 + 0.2, 1.15)) }
    }),
  }
}
