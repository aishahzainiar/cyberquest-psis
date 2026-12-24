import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { ITEMS, MODELS } from './models'
import { flightAt, sceneAt, settleTime, turnsOf } from './sceneState'

const RING = { normal: 0x7c5cff, safe: 0x45e6a8, guard: 0x45e6a8, open: 0x45e6a8, bad: 0xff3b5c, scan: 0xffd166, off: 0x4b4664 }
const PAUSE = 1.6 // seconds before the flights are shown again

function forget(object) {
  object.traverse((child) => { child.geometry?.dispose(); child.material?.dispose() })
}

// The 3D world of one simulation. film: the camera moves a little, and freeze() stops everything. place(spots) gets the positions of all the labels in pixels:
// { id, x, y, top }, where y is below the model and top is above it.
export function createStage(host, scene, { calm, film, place, onSettled }) {
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  host.append(renderer.domElement)

  const world = new T.Scene()
  world.background = new T.Color(0x0c0920)
  world.fog = new T.Fog(0x0c0920, 24, 60)
  world.add(new T.HemisphereLight(0xcfc4ff, 0x2a1a5e, 1.7))
  const sun = new T.DirectionalLight(0xffffff, 2.4)
  sun.position.set(5, 11, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10 })
  world.add(sun)
  for (const [color, x] of [[0x7c3aed, -9], [0xec4899, 9]]) {
    const lamp = new T.PointLight(color, 90, 26)
    lamp.position.set(x, 4, -4)
    world.add(lamp)
  }

  const floor = new T.Mesh(new T.CylinderGeometry(11.5, 11.9, 0.4, 72), new T.MeshStandardMaterial({ color: 0x1d1545, roughness: 0.7 }))
  floor.position.y = -0.22
  floor.receiveShadow = true
  const edge = new T.Mesh(new T.TorusGeometry(11.55, 0.06, 8, 96), new T.MeshBasicMaterial({ color: 0x45e6a8 }))
  edge.rotation.x = Math.PI / 2
  const grid = new T.GridHelper(16, 16, 0x6d4bd8, 0x35276e)
  world.add(floor, edge, grid)

  const dots = new Float32Array(900)
  for (let i = 0; i < dots.length; i += 3) {
    const turn = Math.random() * Math.PI * 2
    const far = 18 + Math.random() * 25
    dots.set([Math.cos(turn) * far, Math.random() * 26 - 8, Math.sin(turn) * far - 8], i)
  }
  const stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(dots, 3)), new T.PointsMaterial({ color: 0xc9aeff, size: 0.13, fog: false }))
  world.add(stars)

  const camera = new T.PerspectiveCamera(38, 1, 0.1, 120)
  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, { enableZoom: false, enablePan: false, minPolarAngle: 0.5, maxPolarAngle: 1.45 })
  renderer.domElement.style.touchAction = 'pan-y' // a finger can still scroll the page
  let flying = false // the camera is on its way to the next view
  controls.addEventListener('start', () => { flying = false })
  const eye = new T.Vector3()
  const target = new T.Vector3()

  const nodes = {}
  for (const [id, [model]] of Object.entries(scene.cast)) {
    const group = MODELS[model]()
    const ring = new T.Mesh(new T.RingGeometry(1.08, 1.24, 48), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, side: T.DoubleSide }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.03
    const dome = new T.Mesh(new T.SphereGeometry(1.75, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0x45e6a8, transparent: true, opacity: 0.17, side: T.DoubleSide, depthWrite: false }))
    const wire = new T.Mesh(new T.IcosahedronGeometry(1.77, 2), new T.MeshBasicMaterial({ color: 0x45e6a8, wireframe: true, transparent: true, opacity: 0.2, depthWrite: false }))
    const holder = new T.Group()
    holder.add(group, ring, dome, wire)
    holder.scale.setScalar(0.001)
    world.add(holder)
    const paints = []
    group.traverse(({ material }) => { if (material) paints.push([material, material.color.clone()]) })
    nodes[id] = { holder, group, ring, dome, wire, paints, dim: 0, fresh: true }
  }

  let step = 0
  let clock = 0
  let settled = false
  let now = sceneAt(scene, 0, false)
  let flights = []
  let tunnels = []

  function aim(jump) {
    const spots = now.look.map((id) => now.nodes[id])
    const xs = spots.map((spot) => spot.x)
    const zs = spots.map((spot) => spot.z)
    const [left, right, back, front] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
    const half = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    const distance = Math.max(9.2, ((right - left) / 2 + 1.9) / (half * camera.aspect) + (front - back) / 2, (front - back) * 0.9 + 8)
    target.set((left + right) / 2, 1.05, (back + front) / 2)
    // Things behind each other are easier to see from higher up, above all on a narrow screen.
    const high = 0.36 + (front - back) * 0.07 + (camera.aspect < 1.4 ? 0.3 : 0)
    eye.set(0.1, high, 1).normalize().multiplyScalar(distance).add(target)
    if (jump) { camera.position.copy(eye); controls.target.copy(target) } else flying = true
  }

  function build() {
    for (const { object } of flights) { world.remove(object); forget(object) }
    flights = (scene.steps[step].send ?? []).flatMap(([from, to, item, , count = 1], index) => Array.from({ length: count }, (_, copy) => {
      const object = ITEMS[item]()
      object.visible = false
      world.add(object)
      return { object, from, to, index, late: copy * 0.16, side: count > 1 ? (copy % 3 - 1) * 0.35 : 0 }
    }))
  }

  function drawTunnels() {
    for (const tunnel of tunnels) { world.remove(tunnel); forget(tunnel) }
    tunnels = now.tunnels.map(([a, b]) => {
      const [from, to] = [a, b].map((id) => new T.Vector3(now.nodes[id].x, 1.15, now.nodes[id].z))
      const tunnel = new T.Mesh(new T.TubeGeometry(new T.LineCurve3(from, to), 24, 0.55, 20), new T.MeshBasicMaterial({ color: 0x45e6a8, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false }))
      const lines = new T.Mesh(new T.TubeGeometry(new T.LineCurve3(from, to), 16, 0.57, 10), new T.MeshBasicMaterial({ color: 0x45e6a8, wireframe: true, transparent: true, opacity: 0.35, depthWrite: false }))
      tunnel.add(lines)
      world.add(tunnel)
      return tunnel
    })
  }

  function settle() {
    settled = true
    now = sceneAt(scene, step, true)
    drawTunnels()
    onSettled(step)
  }

  function go(next, jump = calm) {
    step = next
    clock = 0
    settled = false
    now = sceneAt(scene, step, false)
    drawTunnels()
    build()
    if (calm) settle()
    aim(jump)
  }

  const from = new T.Vector3()
  const to = new T.Vector3()
  function moveFlights() {
    const cycle = turnsOf(scene.steps[step]) * 1.5 + PAUSE
    const start = 0.7
    // After the first time, the flights are shown again and again.
    const time = calm ? 0 : clock < start ? clock : start + ((clock - start) % cycle)
    for (const flight of flights) {
      const { object } = flight
      const part = calm ? 0.55 : flightAt(scene.steps[step], flight.index, time) - flight.late
      object.visible = part > 0 && part < 1
      if (!object.visible) continue
      const [a, b] = [now.nodes[flight.from], now.nodes[flight.to]]
      const ease = part * part * (3 - 2 * part)
      from.set(a.x, 1.25, a.z + 0.7)
      to.set(b.x, 1.25, b.z + 0.7)
      object.position.lerpVectors(from, to, ease)
      object.position.y += Math.sin(part * Math.PI) * 0.9
      object.position.z += flight.side
      object.rotation.y = calm ? 0 : Math.sin(clock * 4) * 0.4
      object.scale.setScalar(1.15 * Math.min(1, part * 8, (1 - part) * 8))
    }
  }

  const spot = new T.Vector3()
  const grey = new T.Color(0x3a3650)
  function moveNodes(time, ease) {
    const spots = []
    for (const [id, node] of Object.entries(nodes)) {
      const { x, z, shown, state } = now.nodes[id]
      const { holder, group, ring } = node
      if (node.fresh || calm) holder.position.set(x, 0, z)
      node.fresh = false
      holder.position.x += (x - holder.position.x) * ease
      holder.position.z += (z - holder.position.z) * ease
      const size = holder.scale.x + ((shown ? 1 : 0.001) - holder.scale.x) * (calm ? 1 : ease * 1.4)
      holder.scale.setScalar(size)
      holder.visible = size > 0.02
      ring.material.color.setHex(RING[state])
      ring.scale.setScalar(calm || state === 'normal' || state === 'off' ? 1 : 1 + Math.sin(time * 4) * 0.07)
      node.dome.visible = node.wire.visible = state === 'guard'
      node.wire.rotation.y = time * 0.3
      node.dim += ((state === 'off' ? 0.8 : 0) - node.dim) * (calm ? 1 : ease)
      for (const [material, color] of node.paints) material.color.copy(color).lerp(grey, node.dim)
      group.position.x = !calm && state === 'bad' ? Math.sin(time * 22) * 0.025 : 0
      group.userData.tick?.(calm ? 1 : time, state)
      spot.set(holder.position.x, 0, holder.position.z + 1.2).project(camera)
      const { clientWidth: w, clientHeight: h } = host
      const at = { id, x: (spot.x + 1) * w / 2, y: (1 - spot.y) * h / 2 }
      spot.set(holder.position.x, group.userData.height, holder.position.z).project(camera)
      spots.push({ ...at, top: (1 - spot.y) * h / 2 })
    }
    place(spots)
  }

  // A slow device gets a simpler picture, so that the movement stays smooth.
  let slow = 0
  function simplify(gap) {
    slow = gap > 0.045 ? slow + 1 : Math.max(0, slow - 1)
    if (slow < 25 || !renderer.shadowMap.enabled) return
    renderer.setPixelRatio(Math.min(1, window.devicePixelRatio))
    renderer.shadowMap.enabled = false
    sun.castShadow = false
    world.traverse(({ material }) => { if (material) material.needsUpdate = true })
  }

  let last = 0
  let time = 0
  let frozen = false
  function frame(ms) {
    const gap = frozen ? 0 : Math.min(0.2, (ms - last) / 1000 || 0)
    last = ms
    time += gap
    simplify(gap)
    clock += gap
    if (!settled && clock >= settleTime(scene.steps[step])) settle()
    const ease = 1 - Math.exp(-gap * 4.5)
    if (flying) {
      camera.position.lerp(eye, ease * 0.7)
      controls.target.lerp(target, ease * 0.7)
      if (camera.position.distanceTo(eye) < 0.02) flying = false
    }
    if (film && !calm && !flying && !frozen) {
      const turn = Math.cos(time * 0.35) * gap * 0.06
      camera.position.sub(controls.target).applyAxisAngle(camera.up, turn).add(controls.target)
    }
    controls.update()
    if (!calm) stars.rotation.y = time / 90
    moveNodes(time, ease)
    moveFlights()
    for (const tunnel of tunnels) tunnel.material.opacity = calm ? 0.2 : 0.17 + Math.sin(time * 3.3) * 0.06
    renderer.render(world, camera)
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    aim(true)
  }
  const watcher = new ResizeObserver(resize)
  watcher.observe(host)
  renderer.setAnimationLoop(frame)
  go(0, true)

  return {
    go,
    freeze(on) { frozen = on },
    dispose() {
      renderer.setAnimationLoop(null)
      watcher.disconnect()
      controls.dispose()
      forget(world)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
