import * as T from 'three'
import { MODELS } from '../scenes/models'
import { COLORS, forget, glow, mesh } from './space'
import { playSound } from '../lib/sound'

const WIDE = 2.7 // of one lane
const FAR = 46
const WAIT = 9 // here the hero waits for a choice

// A hero runs to one gate after another. state: { index, choice, finished, solved }
// onEvent('pass') is called when the hero has gone through the gate of the chosen lane.
export default function run(space, level, { onEvent, hero = 'aina', city = 0x3b2a78 }) {
  const { scene, camera, backdrop, calm } = space
  const lanes = level.lanes
  const xOf = (index) => (index - (lanes.length - 1) / 2) * WIDE
  const width = lanes.length * WIDE

  mesh(scene, new T.BoxGeometry(width + 0.8, 0.3, 90), new T.MeshStandardMaterial({ color: 0x1b1440, roughness: 0.6 }), 0, -0.16, -32)
  for (let i = 0; i <= lanes.length; i += 1) mesh(scene, new T.BoxGeometry(0.09, 0.05, 90), glow(0x45e6a8, 1), xOf(i) - WIDE / 2, 0.02, -32)
  // Things that pass by
  const passing = []
  for (let i = 0; i < 26; i += 1) {
    const side = i % 2 ? 1 : -1
    const height = 3 + ((i * 7) % 5) * 1.5
    const tower = mesh(backdrop, new T.BoxGeometry(2.4, height, 2.4), glow([city, 0x26407e, 0x5b2167][i % 3], 0.35), side * (width / 2 + 3 + (i % 3) * 1.5), height / 2 - 1.2, 8 - i * 3.1)
    mesh(tower, new T.BoxGeometry(2.45, 0.12, 2.45), glow(COLORS[i % 4], 1.4), 0, height / 2 - 0.6)
    passing.push({ object: tower, loop: 26 * 3.1 })
  }
  for (let i = 0; i < 16; i += 1) passing.push({ object: mesh(scene, new T.BoxGeometry(width, 0.04, 0.12), glow(0x6d4bd8, 0.8), 0, 0.01, 8 - i * 5), loop: 80 })

  const runner = MODELS[hero]()
  runner.rotation.y = Math.PI
  scene.add(runner)
  const shadow = mesh(scene, new T.CircleGeometry(0.6, 24), new T.MeshBasicMaterial({ color: 0x67f5ff, transparent: true, opacity: 0.35 }), 0, 0.03, 0)
  shadow.rotation.x = -Math.PI / 2

  const gate = new T.Group()
  scene.add(gate)
  const doors = lanes.map((lane, i) => {
    const door = new T.Group()
    door.userData.id = lane.id
    door.position.x = xOf(i)
    const material = glow(COLORS[i % 4], 1)
    for (const side of [-1, 1]) mesh(door, new T.BoxGeometry(0.2, 3, 0.3), material, side * 1.13, 1.5)
    mesh(door, new T.BoxGeometry(2.46, 0.25, 0.3), material, 0, 3)
    mesh(door, new T.PlaneGeometry(2.1, 2.9), new T.MeshBasicMaterial({ color: COLORS[i % 4], transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false }), 0, 1.5)
    gate.add(door)
    return door
  })

  let state = { index: 0, choice: null }
  let away = calm ? WAIT : FAR
  let sent = false
  let pace = 0

  return {
    update(next) {
      if (next.index !== state.index || (state.finished && !next.finished)) { away = calm ? WAIT : FAR; sent = false }
      if (next.solved && !state.solved) space.celebrate(new T.Vector3(0, 2, -3))
      state = next
    },
    command() {},
    fit(aspect) {
      const back = Math.max(8.5, (width * 0.62) / (Math.tan(T.MathUtils.degToRad(25)) * aspect))
      camera.fov = 50
      camera.position.set(0, 3.9 + back * 0.12, back)
      camera.lookAt(0, 1.5, -6)
    },
    frame(time, gap, ease) {
      const lane = lanes.findIndex((item) => item.id === state.choice)
      const waiting = lane < 0 && away <= WAIT && !state.finished
      const speed = state.solved || waiting ? 0 : lane >= 0 ? 24 : 11
      pace += (speed - pace) * ease
      if (!state.finished) {
        away = Math.max(lane < 0 ? WAIT : -1, away - (calm && lane >= 0 ? 100 : pace * gap))
        if (away <= 0 && lane >= 0 && !sent) {
          sent = true
          space.burst(new T.Vector3(xOf(lane), 1.5, 0), COLORS[lane % 4], 24, 5)
          playSound('pop')
          onEvent('pass')
        }
      }
      gate.visible = !state.finished && away > -1
      gate.position.z = -away
      doors.forEach((door, i) => door.scale.setScalar(i === lane ? 1.05 : 1))
      if (!calm) {
        for (const { object, loop } of passing) {
          object.position.z += pace * gap
          if (object.position.z > 11) object.position.z -= loop
        }
      }
      const x = lane < 0 ? 0 : xOf(lane)
      runner.position.x += (x - runner.position.x) * ease * 1.3
      shadow.position.x = runner.position.x
      const step = calm ? 0 : pace > 1 ? Math.abs(Math.sin(time * 11)) * 0.28 : Math.sin(time * 3) * 0.05 + 0.05
      runner.position.y = step
      runner.rotation.set(calm ? 0 : -pace * 0.006, state.solved ? (calm ? 0 : time * 3) : Math.PI, (runner.position.x - x) * 0.12)
      runner.userData.tick?.(time, state.solved ? 'bad' : 'normal') // both arms up
    },
    anchors: () => doors.map((door) => ({ id: door.userData.id, off: !gate.visible || away > 27, at: new T.Vector3(door.position.x, 3.5, gate.position.z) })),
    dispose: () => forget(gate),
  }
}
