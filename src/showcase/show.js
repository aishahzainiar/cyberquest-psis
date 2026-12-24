import * as T from 'three'
import demos from './demos'
import { joinStudio } from './studio'

// place(spots) gets { id, x, y, size, low } in pixels for every thing that can be clicked.
export function createShow(canvas, id, { calm, place }) {
  const world = new T.Scene()
  world.add(new T.HemisphereLight(0xcfc4ff, 0x2a1a5e, 1.8))
  const sun = new T.DirectionalLight(0xffffff, 2.5)
  sun.position.set(4, 9, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(512, 512)
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 })
  world.add(sun)
  for (const [color, x] of [[0x7c3aed, -6], [0xec4899, 6]]) {
    const lamp = new T.PointLight(color, 60, 20)
    lamp.position.set(x, 3, -3)
    world.add(lamp)
  }
  const add = (object, x = 0, y = 0, z = 0) => {
    object.position.set(x, y, z)
    object.castShadow = !object.material?.transparent
    world.add(object)
    return object
  }
  const floor = add(new T.Mesh(new T.CylinderGeometry(5.2, 5.4, 0.3, 64), new T.MeshStandardMaterial({ color: 0x231a52, roughness: 0.7 })), 0, -0.16, 0)
  floor.receiveShadow = true
  add(new T.Mesh(new T.TorusGeometry(5.22, 0.05, 8, 96), new T.MeshBasicMaterial({ color: 0x45e6a8 }))).rotation.x = Math.PI / 2

  const extras = []
  const demo = demos[id]({ add, keep: (extra) => extras.push(extra) })
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80)
  const pointer = { x: 0, y: 0, nowX: 0, nowY: 0 }
  const spot = new T.Vector3()
  let state = { hits: [], miss: null }
  let since = 9
  let time = 0

  function draw(gap, aspect) {
    since += gap
    if (!calm) time += gap
    demo.move({ ...state, since: calm ? 9 : since }, calm ? 1 : time, gap, calm)

    const [wide, high, middle] = demo.view
    const half = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    const far = Math.max(wide / 2 / (half * aspect), high / 2 / half) + 1.2
    // The picture turns a little with the mouse, and slowly by itself.
    pointer.nowX += (pointer.x - pointer.nowX) * Math.min(1, gap * 5)
    pointer.nowY += (pointer.y - pointer.nowY) * Math.min(1, gap * 5)
    const turn = calm ? 0 : pointer.nowX * 0.3 + Math.sin(time * 0.5) * 0.06
    const lift = 0.3 + (calm ? 0 : pointer.nowY * 0.12)
    camera.position.set(Math.sin(turn) * Math.cos(lift) * far, middle + Math.sin(lift) * far, Math.cos(turn) * Math.cos(lift) * far)
    camera.lookAt(0, middle, 0)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const { clientWidth: w, clientHeight: h } = canvas
    place(Object.entries(demo.targets).map(([name, [object, radius, up]]) => {
      spot.copy(object.position)
      spot.y += up
      const size = (radius * h) / (half * spot.distanceTo(camera.position))
      spot.project(camera)
      return { id: name, x: ((spot.x + 1) * w) / 2, y: ((1 - spot.y) * h) / 2, size }
    }))
  }

  const leave = joinStudio({ canvas, world, camera, draw })

  return {
    update(next) {
      state = next
      since = 0
    },
    look(x, y) { Object.assign(pointer, { x, y }) },
    dispose() {
      extras.forEach((extra) => extra.dispose())
      leave()
    },
  }
}
