import * as T from 'three'
import { joinStudio } from '../showcase/studio'
import { buildHero } from './build'

// How long a mood lasts before the hero is quiet again. Talking and thinking last until the next one.
const LONG = { wave: 2.2, happy: 1.5, no: 1.1, power: 3.4 }
// What the camera shows: [middle, height].
const VIEWS = { bust: [1.95, 2.25], full: [1.7, 3.9] }

// A hero on a canvas. onReady is called when the first picture is there.
export function createHero(canvas, number, view, { calm, onReady }) {
  const world = new T.Scene()
  world.add(new T.HemisphereLight(0xffffff, 0x4c3a9a, 2.1))
  const sun = new T.DirectionalLight(0xffffff, 2.4)
  sun.position.set(2.5, 5, 6)
  const rim = new T.DirectionalLight(0xc084fc, 2)
  rim.position.set(-4, 3, -4)
  world.add(sun, rim)
  const hero = buildHero(number)
  world.add(hero.group)
  const camera = new T.PerspectiveCamera(24, 1, 0.1, 60)
  const [middle, high] = VIEWS[view]
  const pointer = { x: 0, y: 0 }
  const goal = { x: 0, y: 0 }
  let mood = 'idle'
  let age = 9
  let time = number * 1.7
  let shown = false

  // The heroes look at the mouse.
  const follow = ({ clientX, clientY }) => {
    const box = canvas.getBoundingClientRect()
    goal.x = T.MathUtils.clamp((clientX - box.left - box.width / 2) / 420, -1, 1)
    goal.y = T.MathUtils.clamp((clientY - box.top - box.height / 2) / 320, -1, 1)
  }
  if (!calm) window.addEventListener('pointermove', follow, { passive: true })

  const leave = joinStudio({
    canvas,
    world,
    camera,
    draw(gap, aspect) {
      if (!calm) time += gap
      age += gap
      if (age > (LONG[mood] ?? Infinity)) { mood = 'idle'; age = 0 }
      pointer.x += (goal.x - pointer.x) * Math.min(1, gap * 6)
      pointer.y += (goal.y - pointer.y) * Math.min(1, gap * 6)
      hero.act(time, mood, age, { calm, gap, pointer })
      const half = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
      const far = Math.max(high / 2 / half, (view === 'full' ? 1.25 : 0.95) / (half * aspect))
      camera.position.set(0, middle + 0.25, far)
      camera.lookAt(0, middle, 0)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      if (!shown) { shown = true; onReady() }
    },
  })

  return {
    act(next) { mood = next; age = 0 },
    dispose() {
      window.removeEventListener('pointermove', follow)
      leave()
    },
  }
}
