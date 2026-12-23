import * as T from 'three'
import { ITEMS } from '../scenes/models'
import { COLORS, forget, glow, mesh } from './space'
import { playSound } from '../lib/sound'

// A cannon and floating islands with answers. state: { choice, shot: number of shots, hit }
export default function cannon(space, level, { ball = 'patch', onEvent }) {
  const { scene, camera, calm } = space
  const sea = mesh(space.backdrop, new T.PlaneGeometry(90, 70, 40, 30), glow(0x1f3fa8, 0.25, { flatShading: true }), 0, -2.6, -18)
  sea.rotation.x = -Math.PI / 2
  const waves = sea.geometry.attributes.position

  const islands = level.options.map((option, i) => {
    const holder = new T.Group()
    holder.userData.id = option.id
    const rock = mesh(holder, new T.ConeGeometry(1.5, 2.2, 7), new T.MeshStandardMaterial({ color: 0x5b4a8c, flatShading: true }), 0, -1.1)
    rock.rotation.x = Math.PI
    mesh(holder, new T.CylinderGeometry(1.55, 1.5, 0.35, 7), glow(0x1f9d6b, 0.25, { flatShading: true }), 0, 0.12)
    const castle = new T.Group()
    holder.add(castle)
    const wall = glow(COLORS[i % 4], 0.3)
    mesh(castle, new T.BoxGeometry(1.1, 0.9, 0.9), wall, 0, 0.72)
    for (const x of [-0.62, 0.62]) {
      mesh(castle, new T.CylinderGeometry(0.27, 0.3, 1.4, 12), wall, x, 0.95)
      mesh(castle, new T.ConeGeometry(0.38, 0.6, 12), glow(0xffd166, 0.4), x, 1.95)
    }
    mesh(castle, new T.BoxGeometry(0.34, 0.5, 0.05), new T.MeshStandardMaterial({ color: 0x140f2b }), 0, 0.55, 0.47)
    const bubble = mesh(holder, new T.SphereGeometry(1.9, 28, 18), new T.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0, depthWrite: false }), 0, 0.5)
    scene.add(holder)
    return { id: option.id, holder, castle, bubble, base: 0, phase: i * 1.7 }
  })

  const base = new T.Group()
  scene.add(base)
  mesh(base, new T.CylinderGeometry(1, 1.25, 0.5, 28), new T.MeshStandardMaterial({ color: 0x3b2a78 }), 0, 0.1)
  const gun = new T.Group()
  gun.position.y = 0.7
  base.add(gun)
  const barrel = mesh(gun, new T.CylinderGeometry(0.3, 0.42, 2.1, 24), glow(0x7c3aed, 0.35), 0, 0, 0.8)
  barrel.rotation.x = Math.PI / 2
  for (const z of [0.2, 1.75]) mesh(gun, new T.TorusGeometry(0.4, 0.08, 10, 28), glow(0x45e6a8, 1.1), 0, 0, z)
  mesh(gun, new T.SphereGeometry(0.5, 24, 16), glow(0x7c3aed, 0.35))

  // Dots that show where the shot will go
  const dots = Array.from({ length: 12 }, () => mesh(scene, new T.SphereGeometry(0.09, 10, 8), new T.MeshBasicMaterial({ color: 0xffe066 })))
  const shell = ITEMS[ball]()
  shell.visible = false
  scene.add(shell)

  const muzzle = new T.Vector3()
  const target = new T.Vector3()
  const way = (part) => {
    const at = muzzle.clone().lerp(target, part)
    at.y += Math.sin(part * Math.PI) * 2.6
    return at
  }
  let state = { choice: '', shot: 0 }
  let flying = -1
  let bounce = null
  const facing = new T.Quaternion()
  const helper = new T.Object3D()

  function land() {
    const island = islands.find((item) => item.id === state.choice)
    flying = -1
    shell.visible = false
    if (!island) return
    const at = island.holder.position.clone().setY(island.holder.position.y + 1)
    if (state.hit) {
      island.won = true
      space.burst(at, COLORS, 60, 8)
      space.celebrate(at)
    } else {
      space.burst(at, 0xff3b5c, 16, 4)
      bounce = { island, life: 1 }
      playSound('thud')
    }
    onEvent('landed')
  }

  return {
    update(next) {
      const fired = next.shot > state.shot
      state = next
      if (fired) { playSound('cannon'); flying = 0; if (calm) land() }
    },
    command() {},
    fit(aspect) {
      const narrow = aspect < 1.15
      const count = islands.length
      islands.forEach((island, i) => {
        if (narrow) {
          const alone = i === count - 1 && count % 2
          island.holder.position.set(alone ? -1.7 : i % 2 ? 2.3 : -2.3, 0, 0)
          island.base = 5.9 - Math.floor(i / 2) * 4.4 - (i % 2) * 1.5 // room for the labels
          island.holder.position.z = -9 + Math.floor(i / 2) * 1.5
        } else {
          island.holder.position.set((i - (count - 1) / 2) * 5.1, 0, -9 + Math.abs(i - (count - 1) / 2) * 0.9)
          island.base = i % 2 ? 3.1 : 1.2
        }
      })
      base.position.set(0, narrow ? -3.4 : -1.5, narrow ? 1 : 2.5)
      camera.fov = 46
      const half = narrow ? 4 : (count - 1) * 2.55 + 2.4
      const away = Math.max(narrow ? 13 : 9.5, half / (Math.tan(T.MathUtils.degToRad(23)) * aspect) - 8)
      camera.position.set(0, narrow ? 2.6 : 3.2, away)
      camera.lookAt(0, narrow ? 1.4 : 1.3, -5)
    },
    frame(time, gap, ease) {
      if (!calm) {
        for (let i = 0; i < waves.count; i += 1) waves.setZ(i, Math.sin(waves.getX(i) * 0.6 + time * 1.3) * 0.35 + Math.cos(waves.getY(i) * 0.7 + time) * 0.3)
        waves.needsUpdate = true
      }
      const island = islands.find((item) => item.id === state.choice)
      for (const item of islands) {
        item.holder.position.y = item.base + (calm ? 0 : Math.sin(time * 1.1 + item.phase) * 0.22)
        item.holder.rotation.y = calm ? 0 : Math.sin(time * 0.5 + item.phase) * 0.2
        const size = item === island ? 1.12 : 1
        item.holder.scale.setScalar(item.holder.scale.x + (size - item.holder.scale.x) * ease)
        item.castle.visible = !item.won
        const life = bounce?.island === item ? bounce.life : 0
        item.bubble.material.opacity = life * 0.5
      }
      if (bounce) { bounce.life -= gap * 0.9; if (bounce.life <= 0) bounce = null }

      if (island) target.copy(island.holder.position).setY(island.holder.position.y + 1)
      else target.set(calm ? 0 : Math.sin(time * 0.7) * 5, 3, -9)
      helper.position.copy(base.position).setY(base.position.y + 0.7)
      helper.lookAt(target.x, target.y + 2.2, target.z)
      facing.copy(helper.quaternion)
      gun.quaternion.slerp(facing, ease)
      muzzle.set(0, 0, 1.9).applyQuaternion(gun.quaternion).add(helper.position)
      dots.forEach((dot, i) => {
        dot.visible = Boolean(island) && flying < 0 && !island.won
        if (dot.visible) dot.position.copy(way((i + (calm ? 0.5 : (time * 1.5) % 1)) / dots.length))
      })
      if (flying >= 0) {
        flying += gap / 0.85
        shell.visible = true
        shell.position.copy(way(Math.min(1, flying)))
        shell.rotation.x += gap * 9
        shell.scale.setScalar(1.5)
        if (flying >= 1) land()
      }
    },
    anchors: () => islands.map(({ id, holder, base: y }) => ({ id, below: true, at: holder.position.clone().setY(y - 0.35).setZ(holder.position.z + 1.6) })),
    dispose: () => forget(shell),
  }
}
