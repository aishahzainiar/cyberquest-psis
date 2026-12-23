import * as T from 'three'

// The 3D space that every arena game is built in: light, stars, effects, taps and the clock.
// The background is transparent, so the camera picture of a phone can be behind it (AR).

export const COLORS = [0x8b5cf6, 0x22b8f0, 0xf0479b, 0xf5b52e]
export const glow = (color, strength = 0.6, more = {}) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.45, ...more })

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  object.castShadow = !material.transparent
  object.receiveShadow = true
  parent.add(object)
  return object
}

export function forget(object) {
  object.removeFromParent()
  object.traverse((child) => { child.geometry?.dispose(); child.material?.dispose() })
}

export function createSpace(host, { calm, onTap }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const canvas = renderer.domElement
  canvas.style.touchAction = 'pan-y' // a finger can still scroll the page
  host.prepend(canvas)

  const scene = new T.Scene()
  scene.add(new T.HemisphereLight(0xdcd3ff, 0x2a1a5e, 1.9))
  const sun = new T.DirectionalLight(0xffffff, 2.4)
  sun.position.set(5, 12, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 })
  scene.add(sun)
  const camera = new T.PerspectiveCamera(45, 1, 0.1, 160)

  // Everything that the real world replaces in AR.
  const backdrop = new T.Group()
  scene.add(backdrop)
  const dots = new Float32Array(1200)
  for (let i = 0; i < dots.length; i += 3) {
    const [turn, up] = [Math.random() * Math.PI * 2, Math.random() * 1.9 - 0.6]
    dots.set([Math.cos(turn) * 60, up * 38, Math.sin(turn) * 60], i)
  }
  const stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(dots, 3)), new T.PointsMaterial({ color: 0xd7c6ff, size: 0.32 }))
  backdrop.add(stars)

  // Small pieces that fly away, for explosions and confetti.
  const bits = []
  function burst(at, color, count = 26, power = 5) {
    if (calm) return
    for (let i = 0; i < count; i += 1) {
      const bit = mesh(scene, new T.TetrahedronGeometry(0.06 + Math.random() * 0.13), glow(Array.isArray(color) ? color[i % color.length] : color, 1), at.x, at.y, at.z)
      bit.castShadow = false
      bits.push({ bit, life: 1, speed: new T.Vector3().randomDirection().multiplyScalar(power * (0.4 + Math.random())) })
    }
  }
  function moveBits(gap) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const { bit, speed } = bits[i]
      bits[i].life -= gap * 0.9
      speed.y -= gap * 5
      bit.position.addScaledVector(speed, gap)
      bit.rotation.x += gap * 7
      bit.scale.setScalar(Math.max(0.01, bits[i].life))
      if (bits[i].life <= 0) { forget(bit); bits.splice(i, 1) }
    }
  }

  // Taps and drags. A tap gives the id of the thing under the finger.
  const drag = { x: 0, y: 0 } // how far the picture was dragged, in pixels
  let down = null
  const ray = new T.Raycaster()
  function idAt({ clientX, clientY }) {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera)
    for (const { object } of ray.intersectObjects(scene.children, true)) {
      let owner = object
      while (owner && owner.userData.id === undefined) owner = owner.parent
      if (owner?.visible) return owner.userData.id
    }
    return undefined
  }
  canvas.addEventListener('pointerdown', (event) => {
    down = { x: event.clientX, y: event.clientY, fromX: drag.x, fromY: drag.y, moved: false }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!down) return
    const [x, y] = [event.clientX - down.x, event.clientY - down.y]
    if (Math.hypot(x, y) > 7) down.moved = true
    if (down.moved) Object.assign(drag, { x: down.fromX + x, y: down.fromY + y })
  })
  canvas.addEventListener('pointerup', (event) => {
    const tapped = down && !down.moved
    down = null
    const id = tapped ? idAt(event) : undefined
    if (id !== undefined) onTap(id)
  })
  canvas.addEventListener('pointercancel', () => { down = null })

  // A slow device gets a simpler picture, so that the movement stays smooth.
  let slow = 0
  function simplify(gap) {
    slow = gap > 0.045 ? slow + 1 : Math.max(0, slow - 1)
    if (slow < 25 || !renderer.shadowMap.enabled) return
    renderer.setPixelRatio(Math.min(1, window.devicePixelRatio))
    renderer.shadowMap.enabled = false
    sun.castShadow = false
    scene.traverse(({ material }) => { if (material) material.needsUpdate = true })
  }

  const spot = new T.Vector3()
  // Where a point of the world is in the picture, in pixels.
  function pixel(point) {
    spot.copy(point).project(camera)
    return { x: (spot.x + 1) * host.clientWidth / 2, y: (1 - spot.y) * host.clientHeight / 2, seen: spot.z < 1 && Math.abs(spot.x) < 1.02 && Math.abs(spot.y) < 1.1 }
  }

  let watcher = null
  // game: { frame(time, gap, ease), fit(aspect), anchors() }, place(list) puts the labels.
  function run(game, place) {
    watcher = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      game.fit(camera.aspect)
      camera.updateProjectionMatrix()
    })
    watcher.observe(host)
    let last = 0
    renderer.setAnimationLoop((ms) => {
      const gap = Math.min(0.1, (ms - last) / 1000 || 0)
      simplify((ms - last) / 1000 || 0)
      last = ms
      game.frame(calm ? 1 : ms / 1000, gap, calm ? 1 : 1 - Math.exp(-gap * 6))
      moveBits(gap)
      if (!calm) stars.rotation.y = ms / 120000
      renderer.render(scene, camera)
      place(game.anchors().map(({ at, ...more }) => ({ ...more, ...pixel(at) })))
    })
  }

  return {
    calm, scene, camera, backdrop, drag, burst, run,
    celebrate(at = new T.Vector3(0, 2, 0)) {
      for (const x of [-3, 0, 3]) burst(new T.Vector3(at.x + x, at.y + 1.5, at.z), COLORS, 30, 7)
    },
    dispose() {
      renderer.setAnimationLoop(null)
      watcher?.disconnect()
      forget(scene)
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}

// A round, shining floor.
export function floor(space, radius, color = 0x1d1545, y = 0) {
  const base = mesh(space.backdrop, new T.CylinderGeometry(radius, radius + 0.4, 0.4, 72), new T.MeshStandardMaterial({ color, roughness: 0.7 }), 0, y - 0.21, 0)
  const edge = mesh(space.backdrop, new T.TorusGeometry(radius + 0.05, 0.06, 8, 96), new T.MeshBasicMaterial({ color: 0x45e6a8 }), 0, y, 0)
  edge.rotation.x = Math.PI / 2
  return base
}
