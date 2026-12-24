import * as T from 'three'
import demos from './demos'

// All the demos share one 3D renderer, because a browser allows only a few. Every demo has its own canvas,
// gets its picture from the renderer, and rests while it is not on the screen.
let studio = null

function openStudio() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.setScissorTest(true)
  const shows = new Set()
  const size = [0, 0]
  let sharp = Math.min(window.devicePixelRatio, 2)
  let slow = 0
  let last = 0

  function frame(ms) {
    const gap = Math.min(0.1, (ms - last) / 1000)
    const awake = [...shows].filter((show) => show.awake)
    // A slow device gets a simpler picture, so that the movement stays smooth.
    if (awake.length) slow = ms - last > 45 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 25 && renderer.shadowMap.enabled) {
      sharp = Math.min(1, sharp)
      renderer.shadowMap.enabled = false
      for (const { world } of shows) world.traverse(({ material }) => { if (material) material.needsUpdate = true })
    }
    last = ms
    for (const show of awake) {
      const [w, h] = [show.canvas.clientWidth, show.canvas.clientHeight].map((n) => Math.round(n * sharp))
      if (!w || !h) continue
      if (w > size[0] || h > size[1]) {
        size[0] = Math.max(w, size[0])
        size[1] = Math.max(h, size[1])
        renderer.setSize(...size, false)
      }
      renderer.setViewport(0, 0, w, h)
      renderer.setScissor(0, 0, w, h)
      show.draw(gap, w / h)
      renderer.render(show.world, show.camera)
      if (show.canvas.width !== w || show.canvas.height !== h) Object.assign(show.canvas, { width: w, height: h })
      else show.pen.clearRect(0, 0, w, h)
      show.pen.drawImage(renderer.domElement, 0, size[1] - h, w, h, 0, 0, w, h)
    }
  }
  renderer.setAnimationLoop(frame)

  return {
    shows,
    close() {
      renderer.setAnimationLoop(null)
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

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

  studio ??= openStudio()
  const show = { canvas, pen: canvas.getContext('2d'), world, camera, draw, awake: false }
  studio.shows.add(show)
  const watcher = new IntersectionObserver(([entry]) => { show.awake = entry.isIntersecting })
  watcher.observe(canvas)

  return {
    update(next) {
      state = next
      since = 0
    },
    look(x, y) { Object.assign(pointer, { x, y }) },
    dispose() {
      watcher.disconnect()
      extras.forEach((extra) => extra.dispose())
      world.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); object.shadow?.dispose() })
      studio.shows.delete(show)
      if (studio.shows.size) return
      studio.close()
      studio = null
    },
  }
}
