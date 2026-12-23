import * as T from 'three'
import { MODELS } from '../scenes/models'

// The model of a card. Titles are matched without brackets or capitals.
const SHOWN = {
  'confidentiality': 'lock', 'integrity': 'shield', 'availability': 'server', 'authentication': 'scanner', 'non-repudiation': 'file', 'accountability': 'files',
  'firewall': 'wall', 'virtual private network': 'cloud', 'intrusion detection system': 'camera', 'honeypot': 'jar', 'demilitarized zone': 'door', 'network monitoring / diagnostic': 'analyst',
  'data encryption': 'lock', 'security tokens': 'phone', 'multi-factor authentication': 'shield', 'biometrics': 'scanner',
}
const OTHERS = ['shield', 'laptop', 'server', 'lock', 'router', 'cloud', 'gear', 'files', 'phone', 'database', 'camera', 'board']
const COLORS = [0x6d3be0, 0x1668b8, 0xc2255c, 0x0b7285, 0xb8460b, 0x2b7a3d, 0x8a3ab9]

// Models on a round stage. The chosen one turns to the front.
export function createMuseum(host, titles, { calm, onPick }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.domElement.style.touchAction = 'pan-y' // a finger can still scroll the page
  host.append(renderer.domElement)

  const world = new T.Scene()
  world.add(new T.HemisphereLight(0xe6deff, 0x2a1a5e, 2.1))
  const sun = new T.DirectionalLight(0xffffff, 2.6)
  sun.position.set(3, 8, 9)
  world.add(sun)
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 80)

  const count = titles.length
  const far = Math.max(2.6, count * 0.62)
  const part = (Math.PI * 2) / count
  const ring = new T.Group()
  world.add(ring)
  const floor = new T.Mesh(new T.CylinderGeometry(far + 1.6, far + 1.9, 0.3, 72), new T.MeshStandardMaterial({ color: 0x241a55, roughness: 0.6 }))
  floor.position.y = -0.65
  const edge = new T.Mesh(new T.TorusGeometry(far + 1.62, 0.05, 8, 96), new T.MeshBasicMaterial({ color: 0x45e6a8 }))
  edge.rotation.x = Math.PI / 2
  edge.position.y = -0.5
  ring.add(floor, edge)

  const stands = titles.map((title, index) => {
    const name = title.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim()
    const model = MODELS[SHOWN[name] ?? OTHERS[index % OTHERS.length]]()
    if (SHOWN[name] === 'wall') model.userData.front = Math.PI / 2 // its long side is seen from the front
    const base = new T.Mesh(new T.CylinderGeometry(0.95, 1.1, 0.5, 40), new T.MeshStandardMaterial({ color: COLORS[index % COLORS.length], roughness: 0.4 }))
    base.position.y = -0.25
    const stand = new T.Group()
    stand.add(base, model)
    stand.position.set(Math.sin(index * part) * far, 0, Math.cos(index * part) * far)
    stand.rotation.y = index * part
    stand.userData = { index, model }
    ring.add(stand)
    return stand
  })

  let chosen = -1
  let goal = 0
  let drag = null
  // The shortest way round to a model.
  function turnTo(index) {
    chosen = index
    goal = -index * part + Math.round((ring.rotation.y + index * part) / (Math.PI * 2)) * Math.PI * 2
    if (calm) ring.rotation.y = goal
  }

  const ray = new T.Raycaster()
  function modelAt({ clientX, clientY }) {
    const { left, top, width, height } = host.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera)
    let object = ray.intersectObjects(stands, true)[0]?.object
    while (object && object.userData.index === undefined) object = object.parent
    return object?.userData.index
  }
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, from: ring.rotation.y, moved: false }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return
    const by = event.clientX - drag.x
    if (Math.abs(by) > 6) drag.moved = true
    if (drag.moved) ring.rotation.y = goal = drag.from + by * 0.009
  })
  canvas.addEventListener('pointerup', (event) => {
    if (!drag) return
    const { moved } = drag
    drag = null
    const index = moved ? ((Math.round(-ring.rotation.y / part) % count) + count) % count : modelAt(event)
    if (index !== undefined) onPick(index)
  })
  canvas.addEventListener('pointercancel', () => { drag = null })

  let last = 0
  renderer.setAnimationLoop((ms) => {
    const gap = Math.min(0.2, (ms - last) / 1000 || 0)
    last = ms
    const ease = calm ? 1 : 1 - Math.exp(-gap * 6)
    if (!drag) {
      if (chosen < 0 && !calm) goal += gap * 0.25 // it turns slowly until somebody chooses
      ring.rotation.y += (goal - ring.rotation.y) * ease
    }
    for (const { userData: { index, model } } of stands) {
      const now = index === chosen
      model.scale.setScalar(model.scale.x + ((now ? 1.15 : 0.85) - model.scale.x) * ease)
      model.rotation.y = (model.userData.front ?? 0) + (now && !calm ? Math.sin(ms / 900) * 0.45 : 0)
      if (!calm) model.position.y = now ? 0.12 + Math.sin(ms / 500) * 0.08 : 0
      model.userData.tick?.(calm ? 1 : ms / 1000, 'normal')
    }
    renderer.render(world, camera)
  })

  const watcher = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.position.set(0, 4.1, far + (camera.aspect < 1.2 ? 9.4 : 7.8))
    camera.lookAt(0, 0.75, far * 0.55)
    camera.updateProjectionMatrix()
  })
  watcher.observe(host)

  return {
    turnTo,
    dispose() {
      renderer.setAnimationLoop(null)
      watcher.disconnect()
      world.traverse((child) => { child.geometry?.dispose(); child.material?.dispose() })
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
