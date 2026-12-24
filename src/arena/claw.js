import * as T from 'three'
import { MODELS } from '../scenes/models'
import { COLORS, floor, glow, mesh } from './space'
import { playSound } from '../lib/sound'

// A claw machine. The right things have to come out of the shelves. state: { done: [ids], solved }
export default function claw(space, level, { light = 0xf0479b }) {
  const { scene, camera, calm, drag } = space
  floor(space, 12, 0x1d1545, -0.1)
  const metal = new T.MeshStandardMaterial({ color: 0x9aa4d6, roughness: 0.3, metalness: 0.45 })
  const machine = new T.Group()
  scene.add(machine)

  const things = level.items.map((item, i) => {
    const holder = new T.Group()
    holder.userData.id = item.id
    const model = (MODELS[item.model] ?? MODELS.file)()
    model.scale.setScalar(1.45 / Math.max(1.2, model.userData.height || 2))
    holder.add(model)
    const bubble = mesh(holder, new T.SphereGeometry(1.08, 28, 18), new T.MeshBasicMaterial({ color: 0x45e6a8, transparent: true, opacity: 0, depthWrite: false }), 0, 0.72)
    machine.add(holder)
    return { id: item.id, holder, model, bubble, spot: new T.Vector3(), out: 0, phase: i * 1.4 }
  })
  const shelves = Array.from({ length: 3 }, () => mesh(machine, new T.BoxGeometry(1, 0.14, 1.9), glow(0x4b38a0, 0.35)))
  const back = mesh(machine, new T.BoxGeometry(1, 1, 0.12), glow(0x2a1f66, 0.3))
  const roof = mesh(machine, new T.BoxGeometry(1, 0.7, 2.3), glow(light, 0.5))
  const bulbs = Array.from({ length: 11 }, (_, i) => mesh(machine, new T.SphereGeometry(0.12, 12, 8), glow(COLORS[i % 4], 1.4)))
  const posts = [-1, 1].map(() => mesh(machine, new T.CylinderGeometry(0.12, 0.12, 1, 14), glow(light, 0.8)))

  // The claw hangs from the roof.
  const rope = mesh(machine, new T.CylinderGeometry(0.05, 0.05, 1, 10), metal)
  const hand = new T.Group()
  machine.add(hand)
  mesh(hand, new T.SphereGeometry(0.26, 20, 14), glow(0xffd166, 0.7), 0, 0.2)
  const fingers = [0, 1, 2].map((i) => {
    const turn = new T.Group()
    turn.rotation.y = (i / 3) * Math.PI * 2
    hand.add(turn)
    const finger = new T.Group()
    turn.add(finger)
    mesh(finger, new T.CapsuleGeometry(0.06, 0.5, 4, 10), metal, 0.2, -0.12).rotation.z = 0.55
    mesh(finger, new T.CapsuleGeometry(0.055, 0.36, 4, 10), metal, 0.33, -0.55).rotation.z = -0.4
    return finger
  })

  let state = { done: [] }
  let busy = null // { thing, clock, take }
  let top = 6
  let far = 12
  let middle = 2.4
  const rest = new T.Vector3()
  const goal = new T.Vector3()
  return {
    update(next) {
      const changed = things.find(({ id }) => next.done.includes(id) !== state.done.includes(id))
      if (changed) { busy = { thing: changed, clock: 0, take: next.done.includes(changed.id) }; playSound(busy.take ? 'pop' : 'drop') }
      if (next.solved && !state.solved) space.celebrate(new T.Vector3(0, 4, 2))
      state = next
    },
    command() {},
    fit(aspect) {
      const columns = aspect < 1 ? 2 : 3
      const rows = Math.ceil(things.length / columns)
      const [wide, high] = [columns === 2 ? 2.7 : 4.1, columns === 2 ? 2.75 : 2.95]
      things.forEach(({ spot }, i) => spot.set(((i % columns) - (columns - 1) / 2) * wide, (rows - 1 - Math.floor(i / columns)) * high + 0.55, 0))
      const full = columns * wide
      const tall = rows * high + 0.4
      shelves.forEach((shelf, i) => {
        shelf.visible = i < rows
        shelf.scale.x = full
        shelf.position.set(0, i * high + 0.45, 0)
      })
      back.scale.set(full, tall, 1)
      back.position.set(0, tall / 2, -0.95)
      roof.scale.x = full + 0.5
      top = tall + 0.35
      roof.position.set(0, top, 0.1)
      posts.forEach((post, i) => { post.scale.y = tall; post.position.set((i ? 1 : -1) * (full / 2 + 0.1), tall / 2, 1) })
      bulbs.forEach((bulb, i) => bulb.position.set((i / 10 - 0.5) * full, top, 1.3))
      rest.set(0, top - 0.9, 1.1)
      hand.position.copy(rest)
      middle = tall / 2 + 0.25
      camera.fov = 38
      const half = Math.tan(T.MathUtils.degToRad(19))
      far = Math.max((tall / 2 + 0.95) / half, (full / 2 + 0.45) / (half * aspect)) + 1
      camera.position.set(0, middle + 0.5, far)
      camera.lookAt(0, middle, 0)
    },
    frame(time, gap, ease) {
      machine.rotation.y = Math.max(-0.45, Math.min(0.45, drag.x * 0.0022))
      let close = 0
      if (busy) {
        busy.clock += calm ? 5 : gap / 0.9
        const down = Math.sin(Math.min(1, busy.clock) * Math.PI)
        goal.copy(busy.thing.spot).setZ(1.1)
        goal.y = T.MathUtils.lerp(rest.y, busy.thing.spot.y + 1.75, down)
        close = busy.clock > 0.45 ? 1 : 0
        if (busy.clock >= 1) busy = null
      } else goal.set(calm ? 0 : Math.sin(time * 0.7) * 1.6, rest.y, rest.z)
      hand.position.lerp(goal, calm ? 1 : Math.min(1, ease * 2.4))
      fingers.forEach((finger) => { finger.rotation.z += ((close ? -0.25 : 0.2) - finger.rotation.z) * ease })
      rope.scale.y = Math.max(0.1, top - hand.position.y)
      rope.position.set(hand.position.x, (top + hand.position.y) / 2 + 0.2, hand.position.z)
      for (const thing of things) {
        const taken = state.done.includes(thing.id)
        const waits = busy?.thing === thing && busy.clock < 0.45
        thing.out += ((taken && !waits ? 1 : 0) - thing.out) * ease
        thing.holder.position.copy(thing.spot)
        thing.holder.position.z = thing.out * 0.9
        thing.holder.position.y += (calm ? 0 : Math.sin(time * 2 + thing.phase) * 0.06) * thing.out + thing.out * 0.12
        thing.model.rotation.y = calm ? 0 : thing.out * Math.sin(time * 1.5 + thing.phase) * 0.6
        thing.bubble.material.opacity = thing.out * (state.solved ? 0.34 : 0.2)
        thing.bubble.visible = thing.out > 0.02
        thing.model.userData.tick?.(time, state.solved && taken ? 'safe' : 'normal')
      }
      if (!calm) bulbs.forEach((bulb, i) => { bulb.material.emissiveIntensity = 0.6 + (Math.sin(time * 5 + i * 1.3) + 1) * 0.6 })
    },
    anchors: () => things.map(({ id, spot }) => ({ id, below: true, at: machine.localToWorld(new T.Vector3(spot.x, spot.y - 0.02, 1.15)) })),
  }
}
