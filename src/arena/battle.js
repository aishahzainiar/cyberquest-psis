import * as T from 'three'
import { buildHero } from '../heroes/build'
import { ITEMS } from '../scenes/models'
import { COLORS, floor, glow, mesh } from './space'
import { buildBoss } from './boss'
import { playSound } from '../lib/sound'

const REST = { x: 0.6, y: 0 } // where the hero looks

// The hero of the chapter against a boss. A right answer is a hit, and a wrong one lets the boss attack.
// state: { choice, shot: number of answers sent, hit }
export default function battle(space, level, { hero: number = 1, boss: kind = 'virus', onEvent }) {
  const { scene, camera, calm } = space
  const ground = floor(space, 8, 0x241a55)
  const posts = Array.from({ length: 10 }, (_, i) => {
    const turn = (i / 10) * Math.PI * 2
    const post = mesh(space.backdrop, new T.CylinderGeometry(0.16, 0.22, 2.4, 12), glow(0x3b2a78, 0.4), Math.cos(turn) * 7.6, 1.2, Math.sin(turn) * 7.6)
    mesh(post, new T.OctahedronGeometry(0.32), glow(COLORS[i % 4], 1.2), 0, 1.6)
    return post
  })
  const hero = buildHero(number)
  scene.add(hero.group)
  const boss = buildBoss(kind)
  scene.add(boss.group)
  const rings = [0x45e6a8, boss.color].map((color) => {
    const ring = mesh(scene, new T.RingGeometry(1.2, 1.4, 48), new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, opacity: 0.8 }), 0, 0.03)
    ring.rotation.x = -Math.PI / 2
    return ring
  })
  const good = mesh(scene, new T.SphereGeometry(0.42, 24, 16), glow(0x67f5ff, 1.6))
  mesh(good, new T.TorusGeometry(0.66, 0.06, 8, 32), glow(0xffd166, 1.3))
  const evil = ITEMS.evil()
  evil.scale.setScalar(2)
  scene.add(evil)
  good.visible = evil.visible = false

  let state = { choice: '', shot: 0 }
  let flying = -1
  let mood = 'idle'
  let age = 9
  let away = 0 // 1: the boss is gone
  let anger = 0
  let small = 1
  const feel = (next) => { mood = next; age = 0 }
  const from = new T.Vector3()
  const to = new T.Vector3()

  function land() {
    flying = -1
    good.visible = evil.visible = false
    if (state.hit) {
      away = 0.01
      space.burst(to, boss.colors, 60, 8)
      space.celebrate(new T.Vector3(0, 2, 0))
      feel('happy')
    } else {
      space.burst(to, 0xff3b5c, 18, 4)
      playSound('thud')
      feel('no')
    }
    onEvent('landed')
  }

  return {
    update(next) {
      if (next.shot > state.shot) {
        flying = 0
        feel(next.hit ? 'power' : 'think')
        playSound(next.hit ? 'cannon' : 'pop')
      } else if (next.choice && next.choice !== state.choice) feel('wave')
      state = next
      if (flying === 0 && calm) land()
    },
    command() {},
    fit(aspect) {
      const narrow = aspect < 1.1
      const wide = narrow ? 2 : 3.6
      small = narrow ? 0.72 : 1
      hero.group.position.set(-wide, 0, 0.6)
      boss.group.position.set(wide, 2.35 * small, -0.4)
      boss.group.scale.setScalar(small)
      hero.group.scale.setScalar(narrow ? 0.85 : 1.15)
      rings[0].position.x = -wide
      rings[0].position.z = 0.6
      rings[1].position.set(wide, 0.03, -0.4)
      camera.fov = 40
      const far = Math.max(9.5, (wide + 2.2) / (Math.tan(T.MathUtils.degToRad(20)) * aspect))
      camera.position.set(0, 3.1, far)
      camera.lookAt(0, narrow ? 2.4 : 2.2, 0)
      ground.parent.scale.setScalar(1)
    },
    frame(time, gap, ease) {
      age += calm ? 9 : gap
      if (age > 2.4 && mood !== 'idle') feel('idle')
      hero.group.rotation.y = 0.5
      hero.act(time, mood, age, { calm, gap, pointer: REST })
      anger += ((flying >= 0 && !state.hit ? 1 : 0) - anger) * ease
      if (away) away = Math.min(1, away + (calm ? 1 : gap * 0.9))
      boss.group.visible = away < 1
      boss.act(time, anger, away)
      boss.group.rotation.y = -0.35
      boss.group.scale.setScalar(small * Math.max(0.01, (1 + anger * 0.12) * (1 - away)))
      rings.forEach((ring, i) => ring.scale.setScalar(calm ? 1 : 1 + Math.sin(time * 3 + i) * 0.05))
      if (!calm) posts.forEach((post, i) => { post.children[0].rotation.y = time + i })
      if (flying >= 0) {
        flying += gap / 0.8
        const [a, b, ball] = state.hit ? [hero.group, boss.group, good] : [boss.group, hero.group, evil]
        from.copy(a.position).setY(state.hit ? 2 : a.position.y)
        to.copy(b.position).setY(state.hit ? b.position.y : 1.6)
        ball.visible = true
        ball.position.lerpVectors(from, to, Math.min(1, flying))
        ball.position.y += Math.sin(Math.min(1, flying) * Math.PI) * 0.8
        ball.rotation.z = time * 8
        if (flying >= 1) land()
      }
    },
    anchors: () => [{ id: 'boss', off: away > 0, below: true, at: new T.Vector3(boss.group.position.x, 0.25, 1) }],
  }
}
