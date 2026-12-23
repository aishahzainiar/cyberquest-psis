import * as T from 'three'
import { MODELS } from '../scenes/models'
import { floor, forget, glow, mesh } from './space'
import { playSound } from '../lib/sound'

const STEP = T.MathUtils.degToRad(42) // between two things
const REACH = T.MathUtils.degToRad(13) // how far from the middle a thing can be and still be aimed at

// The player stands in the middle and looks around: by dragging, with buttons, or by turning a phone (AR).
// style 'blast': comets that explode. style 'hunt': things or people that get a flag.
// state: { done: [ids], solved }
export default function aim(space, level, { style, onEvent }) {
  const { scene, camera, backdrop, drag, calm } = space
  const blast = style === 'blast'
  const items = level.items
  camera.fov = 58

  if (blast) {
    for (const [color, x, y, z, r] of [[0x7c3aed, -30, 9, -34, 7], [0x0e7490, 36, -4, -20, 5], [0xbe185d, 8, 14, 42, 8]]) {
      const planet = mesh(backdrop, new T.SphereGeometry(r, 32, 24), glow(color, 0.25), x, y, z)
      const ring = mesh(planet, new T.TorusGeometry(r * 1.5, r * 0.07, 6, 64), glow(0xffd9a0, 0.4))
      ring.rotation.x = 1.2
    }
  } else {
    floor(space, 13, 0x241a55, -1.75)
    backdrop.add(new T.GridHelper(24, 24, 0x6d4bd8, 0x3b2a78).translateY(-1.73))
    for (let i = 0; i < 14; i += 1) {
      const turn = (i / 14) * Math.PI * 2
      const height = 4 + (i % 3) * 1.6
      mesh(backdrop, new T.BoxGeometry(1.7, height, 0.5), glow([0x3b2a78, 0x26407e, 0x5b2167][i % 3], 0.3), Math.sin(turn) * 12.4, height / 2 - 1.8, -Math.cos(turn) * 12.4).rotation.y = -turn
    }
  }

  const angleOf = (index) => (index - (items.length - 1) / 2) * STEP
  const things = items.map((item, i) => {
    const holder = new T.Group()
    holder.userData.id = item.id
    const model = (MODELS[item.model] ?? MODELS.file)()
    const inside = new T.Group()
    inside.add(model)
    holder.add(inside)
    const far = blast ? 8.4 : 6.6
    holder.position.set(Math.sin(angleOf(i)) * far, 0, -Math.cos(angleOf(i)) * far)
    holder.rotation.y = -angleOf(i)
    let shell
    if (blast) {
      const middle = (model.userData.height || 2) / 2
      model.scale.setScalar(0.62)
      model.position.y = -middle * 0.62
      shell = mesh(holder, new T.IcosahedronGeometry(1.35, 1), new T.MeshBasicMaterial({ color: 0xff9d3c, wireframe: true, transparent: true, opacity: 0.55 }))
      mesh(holder, new T.SphereGeometry(1.3, 24, 16), new T.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.13, depthWrite: false }))
      const tail = mesh(holder, new T.ConeGeometry(1.1, 4.5, 20, 1, true), new T.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }), 1.4, 1.5, -2)
      tail.rotation.set(0.7, 0, -0.75)
    } else {
      holder.position.y = -1.72
      shell = mesh(holder, new T.RingGeometry(1.1, 1.3, 40), new T.MeshBasicMaterial({ color: 0x7c5cff, side: T.DoubleSide, transparent: true, opacity: 0.9 }), 0, 0.04, 0)
      shell.rotation.x = -Math.PI / 2
    }
    const flag = new T.Group()
    mesh(flag, new T.ConeGeometry(0.28, 0.5, 4), glow(0xff3b5c, 1)).rotation.x = Math.PI
    flag.position.y = (model.userData.height || 2) + 0.5
    flag.visible = false
    if (!blast) holder.add(flag)
    scene.add(holder)
    return { id: item.id, holder, inside, model, shell, flag, height: blast ? 1.45 : model.userData.height || 2, base: holder.position.y, gone: false, hidden: false }
  })

  // The laser
  const beams = []
  function shoot(thing) {
    playSound('laser')
    const from = new T.Vector3(0.7, -1.1, -1).applyQuaternion(camera.quaternion)
    const to = thing.holder.position
    if (!calm) {
      const beam = mesh(scene, new T.CylinderGeometry(0.05, 0.05, from.distanceTo(to), 8), new T.MeshBasicMaterial({ color: 0x67f5ff, transparent: true }))
      beam.position.copy(from).lerp(to, 0.5)
      beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize())
      beams.push(beam)
    }
    space.burst(to, [0xff9d3c, 0xffe066, 0xff4d6d], 34, 6)
  }

  let state = { done: [], solved: false }
  let started = false
  let yaw = items.length % 2 ? 0 : -STEP / 2 // something is in the middle
  let pitch = 0
  let goal = null // the direction the view turns to
  let seenDrag = 0
  let seenDragY = 0
  let locked = null
  let phone = null // the direction of a phone
  let north = null

  function turnTo(angle) {
    goal = angle
    pitch = 0
  }
  // The direction of the picture: 0 is straight ahead, to the right is positive.
  const facing = new T.Vector3()
  function heading() {
    camera.getWorldDirection(facing)
    return Math.atan2(facing.x, -facing.z)
  }
  const between = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

  const tilt = new T.Quaternion()
  const upright = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2) // the camera looks out of the back of the phone
  const euler = new T.Euler()
  const upAxis = new T.Vector3(0, 1, 0)
  const outAxis = new T.Vector3(0, 0, 1)

  return {
    update(next) {
      for (const thing of things) {
        const now = next.done.includes(thing.id)
        if (now && !thing.gone && started && blast) shoot(thing)
        else if (now && !thing.gone && started) playSound('pop')
        thing.gone = now
      }
      if (next.solved && !state.solved) space.celebrate(camera.getWorldDirection(new T.Vector3()).multiplyScalar(8))
      state = next
      started = true
    },
    command(name, value) {
      if (name === 'turn') turnTo((goal ?? heading()) + value * STEP)
      if (name === 'look') turnTo(angleOf(items.findIndex((item) => item.id === value)))
      if (name === 'ar') { backdrop.visible = !value; if (!value) phone = north = null; pitch = 0 }
      if (name === 'phone') phone = value
    },
    fit(aspect) { camera.fov = aspect < 1 ? 66 : 58 },
    frame(time, gap, ease) {
      const moved = drag.x - seenDrag
      const movedY = drag.y - seenDragY
      seenDrag = drag.x
      seenDragY = drag.y
      if (moved || movedY) goal = null
      yaw -= moved * 0.0045
      pitch = Math.max(-0.45, Math.min(0.55, pitch + movedY * 0.003))
      if (phone) {
        const rad = T.MathUtils.degToRad
        euler.set(rad(phone.beta), rad(phone.alpha), -rad(phone.gamma), 'YXZ')
        tilt.setFromEuler(euler).multiply(upright).multiply(new T.Quaternion().setFromAxisAngle(outAxis, -rad(phone.screen)))
        if (north === null) {
          facing.set(0, 0, -1).applyQuaternion(tilt)
          north = Math.atan2(facing.x, -facing.z)
        }
        camera.quaternion.setFromAxisAngle(upAxis, north - yaw).multiply(tilt)
        if (goal !== null) { yaw += between(goal, heading()); goal = null }
      } else {
        if (goal !== null) yaw += between(goal, yaw) * ease
        camera.rotation.set(pitch, -yaw, 0, 'YXZ')
      }

      const here = heading()
      let best = null
      things.forEach((thing, i) => {
        const { holder, inside, model, shell, flag } = thing
        const size = holder.scale.x + ((blast && thing.gone ? 0.001 : 1) - holder.scale.x) * Math.min(1, ease * 1.6)
        holder.scale.setScalar(size)
        holder.visible = size > 0.03
        const off = Math.abs(between(angleOf(i), here))
        if (off < REACH && (!blast || !thing.gone) && (best === null || off < best.off)) best = { id: thing.id, off }
        if (blast) {
          if (!calm) {
            holder.position.y = thing.base + Math.sin(time * 0.9 + i * 1.9) * 0.55
            shell.rotation.set(time * 0.4 + i, time * 0.3, 0)
            inside.rotation.y = Math.sin(time * 0.8 + i) * 0.5
          }
          shell.material.color.setHex(locked === thing.id ? 0x67f5ff : 0xff9d3c)
        } else {
          flag.visible = thing.gone
          flag.position.y = thing.height + 0.55 + (calm ? 0 : Math.sin(time * 5) * 0.12)
          shell.material.color.setHex(thing.gone ? 0xff3b5c : locked === thing.id ? 0x67f5ff : 0x7c5cff)
        }
        model.userData.tick?.(time, !blast && thing.gone && state.solved ? 'bad' : 'normal')
      })
      if ((best?.id ?? null) !== locked) {
        locked = best?.id ?? null
        onEvent('aim', locked)
      }
      for (let i = beams.length - 1; i >= 0; i -= 1) {
        beams[i].material.opacity -= gap * 4
        if (beams[i].material.opacity <= 0) { forget(beams[i]); beams.splice(i, 1) }
      }
      onEvent('heading', here)
    },
    anchors: () => things.map(({ id, holder, base, gone }) => ({
      id, below: true, off: blast && gone, at: new T.Vector3(holder.position.x, base + (blast ? -1.75 : 0.12), holder.position.z),
    })),
  }
}
