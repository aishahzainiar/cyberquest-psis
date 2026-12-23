import * as T from 'three'
import { MODELS } from '../scenes/models'
import { floor, forget, glow, mesh } from './space'
import { playSound } from '../lib/sound'

// A small city in danger. Every place gets one protection. state: { placed: { place: card }, chosen, solved, wrong }
export default function guard(space, level, { night = 0x1d1545 }) {
  const { scene, camera, drag, calm } = space
  const ground = floor(space, 9, night)
  const cards = Object.fromEntries(level.cards.map((card) => [card.id, card]))

  const places = level.places.map((place, i) => {
    const holder = new T.Group()
    holder.userData.id = place.id
    const model = (MODELS[place.model] ?? MODELS.house)()
    holder.add(model)
    const ring = mesh(holder, new T.RingGeometry(1.35, 1.55, 48), new T.MeshBasicMaterial({ color: 0xff3b5c, side: T.DoubleSide }), 0, 0.03, 0)
    ring.rotation.x = -Math.PI / 2
    const dome = mesh(holder, new T.SphereGeometry(1.75, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0x45e6a8, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }))
    const wire = mesh(holder, new T.IcosahedronGeometry(1.77, 2), new T.MeshBasicMaterial({ color: 0x45e6a8, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false }))
    scene.add(holder)
    return { id: place.id, holder, model, ring, dome, wire, card: null, gift: null, grow: 0, phase: i * 1.3 }
  })
  // Red viruses fly around until everything is protected.
  const enemies = Array.from({ length: 4 }, () => {
    const enemy = MODELS.virus()
    enemy.scale.setScalar(0.38)
    scene.add(enemy)
    return enemy
  })

  let state = { placed: {} }
  let shake = 0
  return {
    update(next) {
      for (const place of places) {
        const card = next.placed[place.id] ?? null
        if (card === place.card) continue
        if (place.gift) forget(place.gift)
        place.gift = null
        place.card = card
        place.grow = 0
        if (card) {
          place.gift = new T.Group()
          const model = (MODELS[cards[card].model] ?? MODELS.shield)()
          model.scale.setScalar(0.55)
          place.gift.add(model)
          mesh(place.gift, new T.TorusGeometry(0.62, 0.05, 8, 32), glow(0x45e6a8, 1.2), 0, -0.05).rotation.x = Math.PI / 2
          place.gift.userData.model = model
          place.holder.add(place.gift)
          space.burst(place.holder.position.clone().setY(2.5), 0x45e6a8, 16, 3)
          playSound('shield')
        }
      }
      if (next.wrong && !state.wrong) shake = 1
      if (next.solved && !state.solved) {
        space.celebrate(new T.Vector3(0, 3, 0))
        for (const enemy of enemies) space.burst(enemy.position, 0xff3b5c, 14, 4)
      }
      state = next
    },
    command() {},
    fit(aspect) {
      const narrow = aspect < 1.15
      const count = places.length
      places.forEach(({ holder }, i) => {
        if (narrow) holder.position.set((i % 2 ? 1 : -1) * (i === count - 1 && count % 2 ? 0 : 2), 0, Math.floor(i / 2) * 3.7 - (Math.ceil(count / 2) - 1) * 1.85)
        else holder.position.set((i - (count - 1) / 2) * 3.6, 0, i % 2 ? 1.3 : -1.3)
      })
      const half = narrow ? 3.7 : (count - 1) * 1.8 + 2
      ground.parent.scale.setScalar(Math.max(1, (half + 1.5) / 9))
      camera.fov = 42
      const away = Math.max(narrow ? 12.5 : 9.8, half / (Math.tan(T.MathUtils.degToRad(21)) * aspect) + (narrow ? 4 : 2))
      camera.position.set(0, away * (narrow ? 0.72 : 0.5), away * (narrow ? 0.8 : 0.9))
      camera.lookAt(0, 1, 0.4)
    },
    frame(time, gap, ease) {
      shake = Math.max(0, shake - gap * 1.6)
      scene.rotation.y = Math.max(-0.7, Math.min(0.7, drag.x * 0.004)) + (calm ? 0 : Math.sin(shake * 40) * shake * 0.03)
      for (const place of places) {
        const { model, ring, dome, wire, gift, id, phase } = place
        const chosen = state.chosen === id && !state.solved
        ring.material.color.setHex(state.solved || gift ? 0x45e6a8 : chosen ? 0xffd166 : 0xff3b5c)
        ring.scale.setScalar(chosen && !calm ? 1 + Math.sin(time * 6) * 0.06 : 1)
        place.grow += ((gift ? 1 : 0) - place.grow) * ease
        dome.visible = wire.visible = Boolean(gift)
        dome.scale.setScalar(Math.max(0.01, place.grow))
        wire.scale.setScalar(Math.max(0.01, place.grow))
        wire.rotation.y = time * 0.4
        const weak = state.wrong && !calm
        for (const cover of [dome, wire]) cover.material.color.setHex(weak && Math.sin(time * 16 + phase) > 0 ? 0xffd166 : 0x45e6a8)
        if (gift) {
          gift.position.y = (model.userData.height || 2) + 0.5 + (1 - place.grow) * 5 + (calm ? 0 : Math.sin(time * 2 + phase) * 0.1)
          gift.rotation.y = calm ? 0 : time * 0.9
          gift.userData.model.userData.tick?.(time, 'normal')
        }
        model.userData.tick?.(time, state.solved ? 'safe' : 'normal')
      }
      enemies.forEach((enemy, i) => {
        enemy.visible = !state.solved
        const turn = time * 0.5 + (i * Math.PI) / 2
        enemy.position.set(Math.cos(turn) * 6, 3.6 + Math.sin(time * 1.6 + i) * 0.7, Math.sin(turn) * 4)
        enemy.userData.tick?.(time, 'normal')
      })
    },
    anchors: () => places.map(({ id, holder }) => ({ id, below: true, at: scene.localToWorld(new T.Vector3(holder.position.x, 0, holder.position.z + 1.5)) })),
  }
}
