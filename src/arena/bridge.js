import * as T from 'three'
import { buildHero } from '../heroes/build'
import { COLORS, glow, mesh } from './space'
import { playSound } from '../lib/sound'

const STEP = 3.1 // from one row to the next
const SIDE = 1.45
const AHEAD = { x: 0, y: 0 }

// A bridge of glass: every row has two plates, and only one of them is strong.
// state: { index, choice, picks: { row: option }, finished, solved, wrong }
// onEvent('pass') is called when the hero stands on the chosen plate.
export default function bridge(space, level, { onEvent, hero: number = 1, light = 0x22b8f0 }) {
  const { scene, camera, calm } = space
  const rows = level.items
  const zOf = (row) => -(row + 1) * STEP
  const end = zOf(rows.length) - 0.7

  // Far below: a dark city.
  for (let i = 0; i < 40; i += 1) {
    const high = 2 + ((i * 7) % 6)
    const x = ((i * 37) % 44) - 22
    const tower = mesh(space.backdrop, new T.BoxGeometry(2.2, high, 2.2), glow([0x2a1f66, 0x1c3a6e, 0x4a1c58][i % 3], 0.4), x + Math.sign(x) * 4, -14 + high / 2, -34 + ((i * 13) % 40))
    mesh(tower, new T.BoxGeometry(2.25, 0.12, 2.25), glow(COLORS[i % 4], 1.2), 0, high / 2 - 0.4)
  }
  function island(z, color) {
    mesh(scene, new T.CylinderGeometry(2.6, 2.1, 0.6, 32), new T.MeshStandardMaterial({ color: 0x2c2064 }), 0, -0.3, z)
    const edge = mesh(scene, new T.TorusGeometry(2.6, 0.07, 8, 48), glow(color, 1.2), 0, 0.02, z)
    edge.rotation.x = Math.PI / 2
  }
  island(0.6, 0x45e6a8)
  island(end - 1.2, 0xffd166)
  const cup = new T.Group()
  cup.position.set(0, 0.2, end - 1.8)
  scene.add(cup)
  const gold = glow(0xffc53d, 0.6, { side: T.DoubleSide })
  mesh(cup, new T.CylinderGeometry(0.6, 0.3, 0.9, 24, 1, true), gold, 0, 1.2)
  mesh(cup, new T.CylinderGeometry(0.1, 0.1, 0.5, 12), gold, 0, 0.55)
  mesh(cup, new T.CylinderGeometry(0.45, 0.5, 0.2, 24), gold, 0, 0.25)
  for (const side of [-1, 1]) mesh(cup, new T.TorusGeometry(0.28, 0.06, 8, 20), gold, side * 0.7, 1.25)

  for (const x of [-2.75, 2.75]) mesh(scene, new T.CylinderGeometry(0.07, 0.07, -end, 10), glow(light, 0.9), x, -0.1, end / 2).rotation.x = Math.PI / 2
  const plates = rows.map((row, r) => row.options.map((option, i) => {
    const material = glow(COLORS[i % 4], 0.5, { transparent: true, opacity: 0.45, roughness: 0.1 })
    const plate = mesh(scene, new T.BoxGeometry(2.4, 0.16, 2.2), material, (i - (row.options.length - 1) / 2) * SIDE * 2, -0.08, zOf(r))
    plate.userData.id = option.id
    const frame = new T.LineSegments(new T.EdgesGeometry(plate.geometry), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }))
    plate.add(frame)
    return plate
  }))

  const hero = buildHero(number)
  hero.group.rotation.y = Math.PI
  scene.add(hero.group)
  let state = { index: 0, choice: null, picks: {} }
  let mood = 'idle'
  let age = 9
  let sent = false
  let jump = 1
  let shake = 0
  let look = 0
  const at = new T.Vector3(0, 0, 0.6)
  const from = at.clone()
  const goal = at.clone()
  const feel = (next) => { mood = next; age = 0 }

  function spot(row, id) {
    const index = rows[row]?.options.findIndex((option) => option.id === id) ?? -1
    return index < 0 ? new T.Vector3(0, 0, 0.6) : plates[row][index].position.clone().setY(0)
  }
  function go(place, high = 1) {
    if (place.distanceTo(goal) < 0.05) return
    from.copy(at)
    goal.copy(place)
    jump = calm ? 1 : 0
    if (high) playSound('pop')
  }
  function home() {
    // Behind the row that is asked now, on the plate that was chosen before it.
    const before = state.finished ? rows.length - 1 : state.index - 1
    return before < 0 ? new T.Vector3(0, 0, 0.6) : spot(before, state.picks[rows[before].id])
  }

  return {
    update(next) {
      const old = state
      state = next
      if (next.index !== old.index || next.finished !== old.finished || !next.choice) sent = false
      if (next.wrong && !old.wrong) { shake = 1; feel('no'); playSound('thud') }
      if (next.solved) {
        if (!old.solved) { feel('happy'); space.celebrate(new T.Vector3(0, 2, end)) }
        go(new T.Vector3(0, 0, end - 0.4))
      } else if (next.choice) go(spot(next.index, next.choice))
      else go(home(), 0)
    },
    command() {},
    fit(aspect) {
      const narrow = aspect < 1.1
      camera.fov = narrow ? 58 : 46
      camera.userData.back = narrow ? 8 : 7.2
      camera.userData.up = narrow ? 6.8 : 5.9
    },
    frame(time, gap, ease) {
      age += calm ? 9 : gap
      if (mood !== 'idle' && age > 1.6) feel('idle')
      if (jump < 1) {
        jump = Math.min(1, jump + gap / 0.55)
        at.lerpVectors(from, goal, jump)
        at.y = Math.sin(jump * Math.PI) * 1.3
      } else at.copy(goal)
      if (jump === 1 && state.choice && !state.finished && !sent) { sent = true; onEvent('pass') }
      shake = Math.max(0, shake - gap * 1.1)
      hero.group.position.copy(at)
      hero.group.position.y -= calm ? 0 : Math.sin(shake * Math.PI) * 0.5
      hero.group.rotation.y = state.solved ? 0 : Math.PI
      hero.act(time, jump < 1 ? 'power' : mood, age, { calm, gap, pointer: AHEAD })
      plates.forEach((row, r) => row.forEach((plate) => {
        const picked = state.picks[rows[r].id]
        const now = !state.finished && r === state.index
        const lit = picked === plate.userData.id
        plate.material.opacity = lit ? 0.95 : now ? 0.62 + (calm ? 0 : Math.sin(time * 5) * 0.15) : 0.25
        plate.material.emissive.setHex(state.solved && lit ? 0x45e6a8 : shake > 0 && lit ? 0xff3b5c : plate.material.color.getHex())
        plate.position.y = -0.08 + (shake > 0 && lit && !calm ? Math.sin(time * 40 + r) * 0.07 : 0)
      }))
      if (!calm) cup.rotation.y = time
      const wanted = state.solved ? end + 1 : state.finished ? zOf(rows.length - 1) : Math.min(0.6, at.z)
      look += (wanted - look) * (calm ? 1 : ease * 0.5)
      camera.position.set(0, camera.userData.up, look + camera.userData.back)
      camera.lookAt(0, 0.7, look - 2.8)
    },
    // The names of the two plates that are in front of the hero.
    anchors: () => (rows[state.index]?.options ?? []).map((option, i) => ({
      id: option.id, off: state.finished || Boolean(state.choice), below: true, at: plates[state.index][i].position.clone().add(new T.Vector3(0, 0, 1.2)),
    })),
  }
}
