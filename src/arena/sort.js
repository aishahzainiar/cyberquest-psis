import * as T from 'three'
import { MODELS } from '../scenes/models'
import { COLORS, floor, forget, glow, mesh } from './space'
import { playSound } from '../lib/sound'

// A robot arm takes one box after another from the belt. state: { index, choice, finished, solved, counts: { bin: n } }
// onEvent('pass') is called when the box is in the chosen bin.
export default function sort(space, level, { onEvent }) {
  const { scene, camera, calm, drag } = space
  const bins = level.bins
  const metal = new T.MeshStandardMaterial({ color: 0x8f9ac8, roughness: 0.35, metalness: 0.4 })
  floor(space, 10.5, 0x1d1545)

  // The belt comes from behind, to the middle.
  mesh(scene, new T.BoxGeometry(2, 0.5, 9), new T.MeshStandardMaterial({ color: 0x2c2550 }), 0, 0.55, -5.6)
  const stripes = Array.from({ length: 9 }, (_, i) => mesh(scene, new T.BoxGeometry(1.8, 0.03, 0.18), glow(0x45e6a8, 0.9), 0, 0.82, -10 + i))
  for (const x of [-1.05, 1.05]) mesh(scene, new T.BoxGeometry(0.12, 0.3, 9), glow(0x7c5cff, 0.7), x, 0.85, -5.6)

  // The robot arm
  const robot = new T.Group()
  robot.position.set(0, 0, 0.6)
  scene.add(robot)
  mesh(robot, new T.CylinderGeometry(0.75, 0.95, 0.5, 28), metal, 0, 0.25)
  mesh(robot, new T.SphereGeometry(0.42, 24, 16), glow(0x7c3aed, 0.4), 0, 0.65)
  const arm = [0, 1].map(() => mesh(scene, new T.CylinderGeometry(0.13, 0.17, 1, 14), metal))
  const elbow = mesh(scene, new T.SphereGeometry(0.24, 18, 12), glow(0xf0479b, 0.6))
  const hand = mesh(scene, new T.CylinderGeometry(0.42, 0.5, 0.2, 24), glow(0xffd166, 0.7))
  const shoulder = new T.Vector3(0, 0.75, 0.6)
  const upAxis = new T.Vector3(0, 1, 0)
  function link(part, a, b) {
    part.position.copy(a).lerp(b, 0.5)
    part.scale.y = a.distanceTo(b)
    part.quaternion.setFromUnitVectors(upAxis, b.clone().sub(a).normalize())
  }

  const places = bins.map(() => new T.Vector3())
  const boxes = bins.map((bin, i) => {
    const holder = new T.Group()
    holder.userData.id = bin.id
    const wall = glow(COLORS[i % 4], 0.45, { transparent: true, opacity: 0.55, side: T.DoubleSide })
    mesh(holder, new T.CylinderGeometry(0.95, 0.72, 1.4, 6, 1, true), wall, 0, 0.72)
    mesh(holder, new T.CylinderGeometry(0.72, 0.72, 0.08, 6), glow(COLORS[i % 4], 0.3), 0, 0.05)
    const rim = mesh(holder, new T.TorusGeometry(0.95, 0.07, 8, 6), glow(COLORS[i % 4], 1.2), 0, 1.42)
    rim.rotation.x = Math.PI / 2
    scene.add(holder)
    return holder
  })

  let state = { index: 0, choice: null }
  let load = null // the thing that is on the belt or in the hand
  let clock = 0
  let sent = false
  const start = new T.Vector3(0, 0.85, -9)
  const pick = new T.Vector3(0, 0.85, -1.9)

  function bring(index) {
    if (load) forget(load)
    load = null
    sent = false
    clock = 0
    const item = level.items[index]
    if (!item) return
    load = new T.Group()
    const model = (MODELS[item.model] ?? MODELS.file)()
    model.scale.setScalar(1.25 / Math.max(1.2, model.userData.height || 2))
    load.add(model)
    load.userData.model = model
    load.position.copy(calm ? pick : start)
    scene.add(load)
  }
  bring(0)

  const grip = new T.Vector3(0, 3, -0.6)
  const goal = new T.Vector3()
  return {
    update(next) {
      if (next.finished && !state.finished) { if (load) forget(load); load = null }
      else if (next.index !== state.index || (state.finished && !next.finished)) bring(next.index)
      if (next.choice !== state.choice) clock = 0
      if (next.solved && !state.solved) space.celebrate(new T.Vector3(0, 3, 0))
      state = next
    },
    command() {},
    fit(aspect) {
      const narrow = aspect < 1
      const gap = narrow ? 1.95 : 2.7
      places.forEach((place, i) => {
        const x = (i - (bins.length - 1) / 2) * gap
        place.set(x, 0, 4.1 - Math.abs(x) * (narrow ? 0.1 : 0.35))
        boxes[i].position.copy(place)
      })
      const need = (bins.length * gap + 0.8) / 2 / (Math.tan(T.MathUtils.degToRad(22.5)) * aspect)
      camera.fov = 45
      camera.position.set(0, 5.6 + need * 0.1, Math.max(9.6, need + 4.5))
      camera.lookAt(0, 1.3, 0.6)
    },
    frame(time, gap, ease) {
      clock += calm ? 5 : gap
      const side = Math.max(-0.35, Math.min(0.35, drag.x * 0.0016))
      scene.rotation.y = side
      const bin = bins.findIndex((item) => item.id === state.choice)
      if (!calm && !(bin >= 0)) stripes.forEach((stripe) => { stripe.position.z += gap * 2.4; if (stripe.position.z > -1.2) stripe.position.z -= 9 })
      if (load && !sent) {
        load.userData.model.userData.tick?.(time, 'normal')
        if (bin < 0) load.position.lerp(pick, ease * 0.55)
        else {
          // Down to the box, up, over the bin, and let go.
          const part = Math.min(1, clock / 1.05)
          if (part < 0.2) load.position.lerp(pick, 0.4)
          else {
            const way = (part - 0.2) / 0.8
            const smooth = way * way * (3 - 2 * way)
            load.position.lerpVectors(pick, places[bin], smooth)
            load.position.y = 0.85 + Math.sin(way * Math.PI) * 3 - way * 0.4
            load.rotation.y = way * 4
          }
          if (part >= 1) {
            sent = true
            space.burst(new T.Vector3(places[bin].x, 1.4, places[bin].z), COLORS[bin % 4], 22, 4)
            load.visible = false
            playSound('drop')
            onEvent('pass')
          }
        }
      }
      if (load && !sent && bin >= 0) goal.copy(load.position).add(new T.Vector3(0, 1.35, 0))
      else goal.set(calm ? 0 : Math.sin(time * 0.9) * 0.7, 3.2 + (calm ? 0 : Math.sin(time * 1.7) * 0.15), -0.7)
      grip.lerp(goal, bin >= 0 && load ? 0.5 : ease)
      hand.position.copy(grip)
      elbow.position.copy(shoulder).lerp(grip, 0.5).add(new T.Vector3(0, 1.1, 0))
      link(arm[0], shoulder, elbow.position)
      link(arm[1], elbow.position, grip)
      boxes.forEach((box, i) => { box.position.y = state.solved && !calm ? Math.abs(Math.sin(time * 5 + i)) * 0.5 : 0 })
    },
    anchors: () => boxes.map((box) => ({ id: box.userData.id, below: true, at: scene.localToWorld(new T.Vector3(box.position.x, 0.1, box.position.z + 0.8)) })),
  }
}
