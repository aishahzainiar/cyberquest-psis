import * as T from 'three'
import { ITEMS, MODELS } from '../scenes/models'

// The 3D part of every demo. Each one gets { world, add } and answers:
//   view     [width, height, middle]: what the camera must show
//   targets  { id: [object, radius, middle] }: where the click areas go
//   move(state, time, gap)  shows state = { hits, miss, since }, where since is the seconds after the last click
const GREEN = 0x45e6a8
const RED = 0xff3b5c

const glow = (color, strength = 0.6) => new T.MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: strength })
const near = (from, to, gap, speed = 7) => from + (to - from) * (1 - Math.exp(-gap * speed))
const jump = (since, size = 0.7) => (since < 0.6 ? Math.sin((since / 0.6) * Math.PI) * size : 0)

function ring(add, x, z, size = 1) {
  const mesh = add(new T.Mesh(new T.TorusGeometry(size, 0.05, 8, 48), new T.MeshBasicMaterial({ color: 0x7c5cff })), x, 0.05, z)
  mesh.rotation.x = Math.PI / 2
  return mesh
}

function scenes({ add }) {
  const spots = { hacker: -3, laptop: 0, shield: 3 }
  const nodes = Object.fromEntries(Object.entries(spots).map(([id, x]) => [id, { body: add(MODELS[id](), x, 0, 0), ring: ring(add, x, 0, 1.15) }]))
  const mail = add(ITEMS.trap(), 0, 1.2, 0)
  const dome = add(new T.Mesh(new T.SphereGeometry(1.6, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false })))
  const wire = add(new T.Mesh(new T.IcosahedronGeometry(1.62, 2), new T.MeshBasicMaterial({ color: GREEN, wireframe: true, transparent: true, opacity: 0.25, depthWrite: false })))
  dome.scale.setScalar(0.001)
  return {
    view: [8.6, 3.4, 1.2],
    targets: { hacker: [nodes.hacker.body, 1.15, 1.2], laptop: [nodes.laptop.body, 1.1, 0.9], shield: [nodes.shield.body, 1.15, 1.2] },
    move({ hits, since }, time, gap) {
      const step = hits.length
      const arrived = step > 1 || (step === 1 && since > 0.9)
      const states = {
        hacker: step === 1 ? 'bad' : step === 3 ? 'off' : 'normal',
        laptop: step === 3 ? 'safe' : step === 2 ? 'off' : arrived ? 'bad' : 'normal',
        shield: 'normal',
      }
      for (const [id, { body, ring: circle }] of Object.entries(nodes)) {
        body.userData.tick?.(time, states[id])
        circle.material.color.setHex({ bad: RED, safe: GREEN, off: 0x4b4664 }[states[id]] ?? 0x7c5cff)
      }
      mail.visible = step === 1 && !arrived
      const part = Math.min(1, since / 0.9)
      mail.position.set(-3 + part * 3, 1.3 + Math.sin(part * Math.PI) * 1.1, 0.6)
      mail.rotation.z = part * Math.PI * 2
      nodes.shield.body.position.y = step === 3 ? jump(since) : 0
      dome.scale.setScalar(Math.max(0.001, near(dome.scale.x, step === 3 ? 1 : 0, gap, 5)))
      wire.scale.copy(dome.scale)
      wire.rotation.y = time * 0.4
    },
  }
}

function quiz({ add }) {
  const things = [['virus', 0xec4899], ['trap', 0x38bdf8], ['lock', 0xffc233]].map(([id, color], i) => {
    const x = (i - 1) * 2.7
    const holder = add(new T.Group(), x, 0.85, 0)
    const model = id === 'trap' ? ITEMS.trap() : MODELS[id]()
    model.scale.setScalar(id === 'trap' ? 2 : 0.85)
    model.position.y = id === 'trap' ? 0.95 : id === 'lock' ? 0.1 : 0
    holder.add(model)
    add(new T.Mesh(new T.CylinderGeometry(0.95, 1.1, 0.8, 32), new T.MeshStandardMaterial({ color, roughness: 0.5 })), x, 0.4, 0)
    return { id, x, holder, model, light: ring(add, x, 0, 1.25) }
  })
  return {
    view: [8, 3.7, 1.45],
    targets: Object.fromEntries(things.map(({ id, holder }) => [id, [holder, 1.15, 0.8]])),
    move({ hits, miss, since }, time) {
      for (const { id, x, holder, model, light } of things) {
        const good = hits.at(-1) === id && !miss
        const fresh = since < 0.8
        holder.position.x = x + (miss === id && since < 0.5 ? Math.sin(since * 45) * 0.16 : 0)
        holder.position.y = 0.85 + (good ? jump(since) : 0)
        holder.rotation.y = good && fresh ? (since / 0.8) * Math.PI * 2 : 0
        model.userData.tick?.(time)
        if (id !== 'virus') model.rotation.y = Math.sin(time * 1.3 + x) * 0.35
        light.material.color.setHex(miss === id && fresh ? RED : hits.includes(id) ? GREEN : 0x7c5cff)
      }
    },
  }
}

function letterArt(letter, ink) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#1b1240'
  pen.fillRect(0, 0, 128, 128)
  pen.strokeStyle = pen.fillStyle = ink
  pen.lineWidth = 8
  pen.strokeRect(6, 6, 116, 116)
  pen.font = '900 88px system-ui, sans-serif'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(letter, 64, 70)
  const art = new T.CanvasTexture(canvas)
  art.colorSpace = T.SRGBColorSpace
  return art
}

function labs({ add, keep }) {
  const cubes = [...'TBGF'].map((letter, i) => {
    const arts = [letterArt(letter, '#ff8fc7'), letterArt(String.fromCharCode(letter.charCodeAt(0) - 1), '#45e6a8')]
    arts.forEach(keep)
    const material = new T.MeshStandardMaterial({ map: arts[0], roughness: 0.45, emissive: 0xffffff, emissiveMap: arts[0], emissiveIntensity: 0.45 })
    const cube = add(new T.Mesh(new T.BoxGeometry(1.35, 1.35, 1.35), material), (i - 1.5) * 1.85, 0.85, 0.6)
    return { id: letter, i, cube, material, arts, turn: 0 }
  })
  const lock = add(MODELS.lock(), 0, 1.55, -1.6)
  const lamp = ring(add, 0, -1.6, 0.95)
  lamp.position.y = 1.5
  return {
    view: [8, 3.9, 1.6],
    targets: Object.fromEntries(cubes.map(({ id, cube }) => [id, [cube, 0.92, 0]])),
    move({ hits }, time, gap, calm) {
      for (const one of cubes) {
        const open = hits.includes(one.id)
        one.turn = calm ? Number(open) : near(one.turn, Number(open), gap, 5)
        const art = one.arts[one.turn > 0.5 ? 1 : 0]
        if (one.material.map !== art) one.material.map = one.material.emissiveMap = art
        one.cube.rotation.x = one.turn * Math.PI * 2
        one.cube.position.y = 0.85 + Math.sin(one.turn * Math.PI) * 0.5 + (open ? 0 : Math.sin(time * 2 + one.i) * 0.06)
      }
      const done = hits.length === cubes.length
      lamp.material.color.setHex(done ? GREEN : 0xffc233)
      lock.rotation.y = done && !calm ? near(lock.rotation.y, Math.PI * 2, gap, 3) : Math.sin(time) * 0.25
    },
  }
}

function game({ add }) {
  const server = add(MODELS.server(), 0, 0, -0.6)
  const light = ring(add, 0, -0.6, 1.2)
  const viruses = [[-3.1, 0.4, 0.8], [-1.6, 1.9, 0.6], [1.6, 1.9, 0.6], [3.1, 0.4, 0.8]].map(([x, y, z], i) => {
    const body = add(MODELS.virus(), x, y, z)
    const bits = Array.from({ length: 10 }, (_, k) => {
      const bit = add(new T.Mesh(new T.IcosahedronGeometry(0.13), glow(k % 2 ? 0xffd166 : GREEN)), x, y, z)
      bit.visible = false
      return { bit, turn: (k / 10) * Math.PI * 2 }
    })
    return { id: String(i + 1), i, x, y, z, body, bits, burst: 0 }
  })
  return {
    view: [8.4, 4.1, 1.75],
    targets: Object.fromEntries(viruses.map(({ id, body }) => [id, [body, 0.85, 0.85]])),
    move({ hits }, time, gap, calm) {
      const done = hits.length === viruses.length
      server.userData.tick(time, done ? 'safe' : 'bad')
      light.material.color.setHex(done ? GREEN : RED)
      for (const one of viruses) {
        const caught = hits.includes(one.id)
        one.body.userData.tick(time)
        const size = calm ? Number(!caught) : near(one.body.scale.x, caught ? 0 : 0.72, gap, 9)
        one.body.scale.setScalar(Math.max(0.001, size))
        one.body.visible = size > 0.02
        one.body.position.set(one.x + Math.sin(time * 1.1 + one.i) * 0.2, one.y + Math.sin(time * 1.9 + one.i * 2) * 0.16, one.z)
        one.burst = caught ? one.burst + gap : 0
        for (const { bit, turn } of one.bits) {
          bit.visible = caught && !calm && one.burst < 0.7
          bit.position.set(one.x + Math.cos(turn) * one.burst * 2.6, one.y + 0.85 + Math.sin(turn) * one.burst * 2.6, one.z + 0.3)
          bit.scale.setScalar(Math.max(0.01, 1 - one.burst / 0.7))
        }
      }
    },
  }
}

function simulator({ add }) {
  const laptop = add(MODELS.laptop(), 0, 0, 2.3)
  laptop.scale.setScalar(0.75)
  const sweep = add(new T.Mesh(new T.CircleGeometry(4.6, 32, 0, 0.7), new T.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false })), 0, 0.04, 0)
  sweep.rotation.x = -Math.PI / 2
  for (const r of [1.6, 3.1, 4.6]) add(new T.Mesh(new T.TorusGeometry(r, 0.02, 6, 72), new T.MeshBasicMaterial({ color: 0x2b8f72 })), 0, 0.03, 0).rotation.x = Math.PI / 2
  const grey = new T.Color(0x2a2448)
  const devices = [['router', -3, 0], ['server', 0, -1.9], ['camera', 3, 0]].map(([id, x, z]) => {
    const body = add(MODELS[id](), x, 0, z)
    const paints = []
    body.traverse(({ material }) => { if (material) paints.push([material, material.color.clone(), material.emissiveIntensity]) })
    return { id, x, z, body, paints, light: ring(add, x, z, 1.05), dark: 1, wave: ring(add, x, z, 1) }
  })
  return {
    view: [8.4, 4, 1.35],
    targets: Object.fromEntries(devices.map(({ id, body }) => [id, [body, 1.1, id === 'router' ? 0.8 : 1.4]])),
    move({ hits, since }, time, gap, calm) {
      laptop.userData.tick(time, 'safe')
      sweep.rotation.z = -time * 1.5
      for (const one of devices) {
        const found = hits.includes(one.id)
        one.body.userData.tick(time, 'normal')
        one.dark = calm ? Number(!found) : near(one.dark, found ? 0 : 1, gap)
        for (const [material, color, strength] of one.paints) {
          material.color.copy(color).lerp(grey, one.dark * 0.85)
          if (one.dark > 0.02) { material.emissive.copy(material.color); material.emissiveIntensity = strength * (1 - one.dark) }
        }
        one.light.material.color.setHex(!found ? 0x7c5cff : { router: GREEN, server: 0xffd166, camera: RED }[one.id])
        one.wave.visible = !calm && hits.at(-1) === one.id && since < 0.8
        one.wave.scale.setScalar(1 + since * 1.6)
        one.wave.material.color.setHex(GREEN)
      }
    },
  }
}

export default { scenes, 'quiz-games': quiz, labs, game, simulator }
