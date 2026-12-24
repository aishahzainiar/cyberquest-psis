import * as T from 'three'

// The 3D models of the simulations, made from simple shapes. The front of a model looks at +z.
// userData.height is where a speech bubble goes. userData.tick(time, state) moves the parts.
export const mat = (color, glow = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1, emissive: color, emissiveIntensity: glow, ...more })

export function part(group, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz)
  mesh.castShadow = !material.transparent
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}
export const box = (w, h, d) => new T.BoxGeometry(w, h, d)
export const ball = (r) => new T.SphereGeometry(r, 24, 16)
export const tube = (top, bottom, h, sides = 24) => new T.CylinderGeometry(top, bottom, h, sides)

function make(height, build) {
  const group = new T.Group()
  group.userData.height = height
  build(group)
  return group
}

// look: { body, hat, hood, mask, cap, cape, glasses, headset }
const person = (look) => () => make(2.5, (g) => {
  const body = mat(look.body)
  const skin = mat(look.hood ? 0x120d1c : look.skin ?? 0xf2b98a) // a hood hides the face
  part(g, new T.CapsuleGeometry(0.42, 0.62, 6, 20), body, 0, 0.78)
  const arms = [-1, 1].map((side) => part(g, new T.CapsuleGeometry(0.12, 0.5, 4, 10), body, side * 0.52, 0.9, 0.05, 0, 0, side * 0.35))
  const head = new T.Group()
  head.position.y = 1.72
  g.add(head)
  part(head, ball(0.42), skin)
  const eye = mat(look.mask ? 0xff4d6d : 0x1b1330, look.mask ? 1.6 : 0)
  part(head, ball(look.hood ? 0.085 : 0.06), eye, -0.15, 0.03, look.hood ? 0.36 : look.mask ? 0.5 : 0.38)
  part(head, ball(look.hood ? 0.085 : 0.06), eye, 0.15, 0.03, look.hood ? 0.36 : look.mask ? 0.5 : 0.38)
  if (look.hair) part(head, new T.SphereGeometry(0.45, 24, 12, 0, Math.PI * 2, 0, 1.45), mat(look.hair), 0, 0.03, -0.05, -0.35)
  if (look.hijab) {
    part(head, new T.SphereGeometry(0.49, 24, 16, 0, Math.PI * 2, 0, 2.2), mat(look.hijab), 0, 0.02, -0.11, -0.55)
    part(g, tube(0.3, 0.5, 0.42), mat(look.hijab), 0, 1.3)
  }
  if (look.mask && !look.hood) part(head, new T.TorusGeometry(0.4, 0.11, 8, 28), mat(0x14101f), 0, 0.03, 0.03, Math.PI / 2)
  if (look.hood) {
    part(head, new T.SphereGeometry(0.52, 24, 16, 0, Math.PI * 2, 0, 2), mat(look.hood), 0, 0.03, -0.14, -0.6)
    part(head, new T.ConeGeometry(0.2, 0.35, 16), mat(look.hood), 0, 0.42, -0.3, -0.8)
  }
  if (look.hat) {
    part(head, tube(0.68, 0.68, 0.06), mat(look.hat), 0, 0.27)
    part(head, tube(0.33, 0.38, 0.42), mat(look.hat), 0, 0.48)
    part(head, tube(0.385, 0.39, 0.09), mat(look.band ?? 0x7c3aed), 0, 0.34)
  }
  if (look.cap) {
    part(head, new T.SphereGeometry(0.45, 24, 10, 0, Math.PI * 2, 0, 1.4), mat(look.cap), 0, 0.08)
    part(head, box(0.5, 0.05, 0.3), mat(look.cap), 0, 0.16, 0.45)
  }
  if (look.tie) part(g, new T.ConeGeometry(0.09, 0.5, 4), mat(look.tie), 0, 1.02, 0.42, Math.PI)
  g.userData.tick = (time, state) => {
    head.rotation.z = Math.sin(time * 1.4) * 0.06
    head.rotation.x = state === 'off' ? 0.45 : 0
    const wave = state === 'bad' ? Math.sin(time * 14) * 0.25 : Math.sin(time * 1.8) * 0.08
    arms.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * (0.35 + (state === 'bad' ? 1.7 : 0)) + wave })
  }
})

function screenArt(color) {
  return [mat(color, 0.7), { normal: 0x38bdf8, safe: 0x34d399, guard: 0x34d399, bad: 0xff3b5c, off: 0x15121f, scan: 0xffd166, open: 0x38bdf8 }]
}
function screenTick(material, colors) {
  return (time, state) => {
    material.color.setHex(colors[state] ?? colors.normal)
    material.emissive.copy(material.color)
    material.emissiveIntensity = state === 'bad' ? 0.7 + Math.sin(time * 9) * 0.5 : state === 'off' ? 0 : 0.75
  }
}

const building = (color, floors, roof) => () => make(floors * 0.85 + 1.1, (g) => {
  part(g, box(1.9, floors * 0.85, 1.4), mat(color), 0, floors * 0.425)
  const light = mat(0xffe08a, 0.8)
  for (let y = 0; y < floors; y += 1) for (const x of [-0.6, 0, 0.6]) if (y || x) part(g, box(0.32, 0.4, 0.04), light, x, y * 0.85 + 0.48, 0.71)
  part(g, box(0.42, 0.62, 0.05), mat(0x2b1d57), 0, 0.31, 0.72)
  if (roof === 'gable') part(g, new T.ConeGeometry(1.55, 0.9, 4), mat(0xb4325a), 0, floors * 0.85 + 0.45, 0, 0, Math.PI / 4)
  else if (roof === 'bank') {
    const roofShape = new T.Shape([new T.Vector2(-1.25, 0), new T.Vector2(1.25, 0), new T.Vector2(0, 0.75)])
    part(g, new T.ExtrudeGeometry(roofShape, { depth: 1.8, bevelEnabled: false }), mat(0xe9d8a6), 0, floors * 0.85, -0.8)
    for (const x of [-0.85, -0.3, 0.3, 0.85]) part(g, tube(0.09, 0.09, floors * 0.85), mat(0xfff3d1), x, floors * 0.425, 0.85)
  } else part(g, box(2.05, 0.14, 1.55), mat(0x8b7bd8), 0, floors * 0.85 + 0.07)
})

export const MODELS = {
  user: person({ body: 0x2f80ed, hair: 0x3a2318 }),
  aina: person({ body: 0x8b5cf6, hijab: 0xec4899 }),
  worker: person({ body: 0x0d9488, hair: 0x1b1320, tie: 0xffd166 }),
  boss: person({ body: 0x334155, hair: 0x6b7280, tie: 0xe11d48 }),
  analyst: person({ body: 0x0369a1, cap: 0x45e6a8 }),
  guard: person({ body: 0x1e3a8a, cap: 0x1e40af, tie: 0xffd166 }),
  hacker: person({ body: 0x231a33, hood: 0x2d2342, mask: true }),
  whitehat: person({ body: 0xdbeafe, hat: 0xffffff, band: 0x38bdf8 }),
  blackhat: person({ body: 0x18141f, hat: 0x0f0c16, band: 0xe11d48, mask: true }),
  greyhat: person({ body: 0x6b7280, hat: 0x9ca3af, band: 0x4b5563 }),
  kiddie: person({ body: 0xf59e0b, cap: 0xef4444, skin: 0xf7c9a0 }),

  laptop: () => make(1.9, (g) => {
    part(g, box(1.7, 0.1, 1.15), mat(0x9aa3c7), 0, 0.5, 0.1)
    part(g, box(1.4, 0.02, 0.6), mat(0x4b4f77), 0, 0.56, 0)
    part(g, box(1.9, 0.44, 1.35), mat(0x3b2a78), 0, 0.22, 0.05)
    part(g, box(1.7, 1.1, 0.08), mat(0x9aa3c7), 0, 1.1, -0.52, -0.18)
    const [screen, colors] = screenArt(0x38bdf8)
    part(g, box(1.52, 0.92, 0.03), screen, 0, 1.105, -0.47, -0.18)
    g.userData.tick = screenTick(screen, colors)
  }),
  phone: () => make(2.5, (g) => {
    part(g, box(1.05, 1.95, 0.14), mat(0x272043), 0, 1.15, 0, -0.12)
    const [screen, colors] = screenArt(0x38bdf8)
    part(g, box(0.9, 1.66, 0.03), screen, 0, 1.155, 0.08, -0.12)
    part(g, tube(0.6, 0.7, 0.16), mat(0x3b2a78), 0, 0.08)
    g.userData.tick = screenTick(screen, colors)
  }),
  server: () => make(2.8, (g) => {
    part(g, box(1.25, 2.4, 1.1), mat(0x2c2550), 0, 1.2)
    const lights = []
    for (let i = 0; i < 5; i += 1) {
      part(g, box(1.08, 0.34, 0.06), mat(0x4a4180), 0, 0.42 + i * 0.44, 0.55)
      for (const x of [0.2, 0.34, 0.45]) lights.push(part(g, ball(0.045), mat(0x45e6a8, 1.4), x, 0.42 + i * 0.44, 0.6))
      part(g, box(0.45, 0.05, 0.02), mat(0x1a1438), -0.25, 0.42 + i * 0.44, 0.59)
    }
    g.userData.tick = (time, state) => lights.forEach(({ material }, i) => {
      material.color.setHex(state === 'bad' ? 0xff3b5c : state === 'scan' ? 0xffd166 : state === 'off' ? 0x222222 : 0x45e6a8)
      material.emissive.copy(material.color)
      material.emissiveIntensity = state === 'off' ? 0 : Math.sin(time * (state === 'bad' ? 14 : 5) + i * 1.9) > -0.2 ? 1.7 : 0.15
    })
  }),
  database: () => make(2.2, (g) => {
    for (let i = 0; i < 3; i += 1) {
      part(g, tube(0.75, 0.75, 0.48, 32), mat(0x0e7490), 0, 0.3 + i * 0.58)
      part(g, tube(0.77, 0.77, 0.06, 32), mat(0x67e8f9, 0.8), 0, 0.56 + i * 0.58)
    }
  }),
  router: () => make(1.9, (g) => {
    part(g, box(1.5, 0.36, 0.9), mat(0xe5e7ff), 0, 0.4)
    for (const x of [-0.55, 0, 0.55]) part(g, tube(0.04, 0.05, 1), mat(0x4b4f77), x, 1, -0.35, 0, 0, x * -0.35)
    for (const x of [-0.4, -0.15, 0.1]) part(g, ball(0.05), mat(0x45e6a8, 1.6), x, 0.42, 0.46)
    const rings = [0.35, 0.6, 0.85].map((r) => part(g, new T.TorusGeometry(r, 0.025, 6, 32, Math.PI * 0.7), mat(0x38bdf8, 1.2, { transparent: true }), 0, 1.35, 0, 0, 0, Math.PI * 0.15))
    g.userData.tick = (time, state) => rings.forEach((ring, i) => {
      ring.material.opacity = state === 'off' ? 0 : 0.25 + 0.6 * Math.max(0, Math.sin(time * 4 - i))
      ring.material.color.setHex(state === 'bad' ? 0xff3b5c : 0x38bdf8)
      ring.material.emissive.copy(ring.material.color)
    })
  }),
  wall: () => make(2.5, (g) => {
    const bricks = [mat(0xc2410c), mat(0xea580c), mat(0x9a3412)]
    for (let y = 0; y < 5; y += 1) for (let z = 0; z < 4; z += 1) part(g, box(0.42, 0.36, 0.66), bricks[(y * 3 + z) % 3], 0, 0.22 + y * 0.4, -1.05 + z * 0.7 + (y % 2) * 0.12)
    const flames = [-0.8, 0, 0.8].map((z) => part(g, new T.ConeGeometry(0.2, 0.55, 10), mat(0xffb020, 1.4), 0, 2.35, z))
    g.userData.tick = (time) => flames.forEach((flame, i) => flame.scale.set(1, 0.85 + Math.sin(time * 9 + i * 2) * 0.25, 1))
  }),
  cloud: () => make(2.9, (g) => {
    const white = mat(0xc7d2fe, 0.25)
    const puff = new T.Group()
    g.add(puff)
    for (const [x, y, r] of [[-0.7, 1.55, 0.48], [0, 1.75, 0.68], [0.72, 1.55, 0.5], [0, 1.42, 0.5]]) part(puff, ball(r), white, x, y)
    g.userData.tick = (time) => { puff.position.y = Math.sin(time * 1.3) * 0.1 }
  }),
  house: building(0xf4a259, 2, 'gable'),
  office: building(0x4c3d9e, 3),
  bank: building(0xd9c48f, 2, 'bank'),
  door: () => make(2.8, (g) => {
    const frame = mat(0x8b7bd8)
    part(g, box(0.16, 2.4, 0.22), frame, -0.75, 1.2)
    part(g, box(0.16, 2.4, 0.22), frame, 0.75, 1.2)
    part(g, box(1.66, 0.16, 0.22), frame, 0, 2.45)
    const hinge = new T.Group()
    hinge.position.x = -0.67
    g.add(hinge)
    part(hinge, box(1.32, 2.3, 0.1), mat(0x7a4a21), 0.67, 1.16)
    part(hinge, ball(0.08), mat(0xffd166, 0.5), 1.18, 1.1, 0.1)
    part(g, box(0.26, 0.4, 0.1), mat(0x1a1438), 1.05, 1.25, 0.1)
    const lamp = part(g, ball(0.07), mat(0xff3b5c, 1.6), 1.05, 1.35, 0.17)
    g.userData.tick = (time, state) => {
      const open = state === 'open'
      hinge.rotation.y += ((open ? -1.75 : 0) - hinge.rotation.y) * 0.09
      lamp.material.color.setHex(open || state === 'safe' ? 0x45e6a8 : 0xff3b5c)
      lamp.material.emissive.copy(lamp.material.color)
    }
  }),
  lock: () => make(2.3, (g) => padlock(g, 1.5)),
  shield: () => make(2.5, (g) => {
    const face = new T.Shape()
    face.moveTo(0, -0.95)
    face.bezierCurveTo(0.85, -0.4, 0.8, 0.3, 0.75, 0.7)
    face.quadraticCurveTo(0.35, 0.72, 0, 0.98)
    face.quadraticCurveTo(-0.35, 0.72, -0.75, 0.7)
    face.bezierCurveTo(-0.8, 0.3, -0.85, -0.4, 0, -0.95)
    const spin = new T.Group()
    spin.position.y = 1.25
    g.add(spin)
    part(spin, new T.ExtrudeGeometry(face, { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.05 }), mat(0x7c3aed, 0.2), 0, 0, -0.08)
    part(spin, new T.ExtrudeGeometry(face, { depth: 0.1, bevelEnabled: false }), mat(0x45e6a8, 0.6), 0, 0, 0.1).scale.setScalar(0.66)
    g.userData.tick = (time) => { spin.rotation.y = Math.sin(time * 1.2) * 0.45 }
  }),
  file: () => make(2, (g) => paper(g, 1.05)),
  files: () => make(2.1, (g) => {
    part(g, box(1.5, 1.05, 0.5), mat(0xf2b33d), 0, 0.62)
    part(g, box(0.6, 0.2, 0.5), mat(0xf2b33d), -0.42, 1.2)
    for (const x of [-0.35, 0, 0.35]) part(g, box(0.5, 0.75, 0.04), mat(0xffffff, 0.1), x, 1.2, x * 0.2, 0, 0, x * -0.3)
  }),
  usb: () => make(1.4, (g) => usb(g, 0.55)),
  virus: () => make(2.4, (g) => virus(g, 1.2, 0.62)),
  camera: () => make(3, (g) => {
    part(g, tube(0.06, 0.09, 2.3), mat(0x8b7bd8), 0, 1.15)
    const head = new T.Group()
    head.position.y = 2.4
    g.add(head)
    part(head, box(0.42, 0.36, 0.8), mat(0xe5e7ff), 0, 0, 0.1)
    part(head, tube(0.15, 0.17, 0.16), mat(0x141024), 0, 0, 0.56, Math.PI / 2)
    const lamp = part(head, ball(0.05), mat(0xff3b5c, 2), 0.13, 0.11, 0.51)
    g.userData.tick = (time) => { head.rotation.y = Math.sin(time * 0.9) * 0.7; lamp.visible = Math.sin(time * 6) > 0 }
  }),
  scanner: () => make(2.2, (g) => {
    part(g, box(0.3, 1.1, 0.3), mat(0x4b4f77), 0, 0.55)
    part(g, box(1, 0.16, 0.8), mat(0x272043), 0, 1.2, 0.08, 0.5)
    for (const r of [0.08, 0.16, 0.24]) part(g, new T.TorusGeometry(r, 0.022, 6, 24), mat(0x45e6a8, 1.3), 0, 1.31, 0.12, -Math.PI / 2 + 0.5)
    const beam = part(g, box(0.85, 0.02, 0.05), mat(0x67e8f9, 2), 0, 1.34, 0.1, 0.5)
    g.userData.tick = (time) => { const s = Math.sin(time * 3) * 0.28; beam.position.set(0, 1.35 - s * 0.5, 0.12 + s) }
  }),
  fire: () => make(2.2, (g) => {
    const flames = [[0, 0, 0.55, 1.6, 0xff6b1a], [-0.45, 0.15, 0.36, 1.05, 0xff8f1f], [0.45, 0.1, 0.36, 1.15, 0xff8f1f], [0, 0.35, 0.3, 0.95, 0xffe066]]
      .map(([x, z, r, h, color]) => part(g, new T.ConeGeometry(r, h, 14), mat(color, 1.1), x, h / 2, z))
    g.userData.tick = (time) => flames.forEach((flame, i) => { flame.scale.y = 1 + Math.sin(time * 10 + i * 1.7) * 0.2; flame.rotation.z = Math.sin(time * 6 + i) * 0.1 })
  }),
  flood: () => make(1.6, (g) => {
    const water = part(g, new T.PlaneGeometry(5, 4, 24, 18), mat(0x2b8cff, 0.35, { transparent: true, opacity: 0.72, side: T.DoubleSide }), 0, 0.5, 0, -Math.PI / 2)
    const points = water.geometry.attributes.position
    g.userData.tick = (time) => {
      for (let i = 0; i < points.count; i += 1) points.setZ(i, Math.sin(points.getX(i) * 2 + time * 3) * 0.12 + Math.cos(points.getY(i) * 2.4 + time * 2) * 0.1)
      points.needsUpdate = true
      water.geometry.computeVertexNormals()
    }
  }),
  jar: () => make(2.2, (g) => {
    part(g, new T.SphereGeometry(0.78, 28, 18), mat(0xf59e0b, 0.35), 0, 0.8).scale.y = 0.95
    part(g, tube(0.5, 0.55, 0.28), mat(0xb45309), 0, 1.55)
    const drops = [-0.35, 0.05, 0.4].map((x) => part(g, ball(0.13), mat(0xffd166, 0.7), x, 1.4, 0.45))
    g.userData.tick = (time) => drops.forEach((drop, i) => { drop.position.y = 1.4 - ((time * 0.25 + i * 0.35) % 0.9) })
  }),
  board: () => make(2.8, (g) => {
    part(g, box(1.9, 1.5, 0.1), mat(0xf8f4ff, 0.12), 0, 1.65)
    part(g, box(2.05, 1.65, 0.06), mat(0x7c3aed), 0, 1.65, -0.05)
    for (const x of [-0.7, 0.7]) part(g, tube(0.05, 0.05, 1), mat(0x8b7bd8), x, 0.45, -0.05)
    for (let i = 0; i < 3; i += 1) {
      part(g, box(0.2, 0.2, 0.05), mat(0x10b981, 0.6), -0.66, 2.1 - i * 0.44, 0.06)
      part(g, box(1.05, 0.09, 0.04), mat(0x6d5fa8), 0.12, 2.1 - i * 0.44, 0.06)
    }
  }),
  scales: () => make(2.8, (g) => {
    const gold = mat(0xffd166, 0.25)
    part(g, tube(0.5, 0.62, 0.16), gold, 0, 0.08)
    part(g, tube(0.06, 0.08, 2), gold, 0, 1.1)
    const beam = new T.Group()
    beam.position.y = 2.15
    g.add(beam)
    part(beam, box(2, 0.08, 0.08), gold)
    for (const x of [-0.95, 0.95]) {
      part(beam, new T.ConeGeometry(0.38, 0.8, 16, 1, true), mat(0xffe9b0, 0.2, { transparent: true, opacity: 0.35 }), x, -0.42)
      part(beam, tube(0.42, 0.28, 0.12), gold, x, -0.85)
    }
    g.userData.tick = (time) => { beam.rotation.z = Math.sin(time * 1.3) * 0.12 }
  }),
  bin: () => make(1.9, (g) => {
    part(g, tube(0.55, 0.42, 1.1), mat(0x64748b), 0, 0.55)
    part(g, new T.TorusGeometry(0.55, 0.05, 8, 28), mat(0x94a3b8), 0, 1.1, 0, Math.PI / 2)
    for (const x of [-0.2, 0.15]) part(g, new T.DodecahedronGeometry(0.24), mat(0xffffff, 0.1), x, 1.15, x)
  }),
  bag: () => make(2, (g) => money(g, 0.7, 1)),
  drive: () => make(1.7, (g) => {
    part(g, box(1.3, 0.5, 1), mat(0x10705a), 0, 0.3)
    part(g, box(1.3, 0.5, 1), mat(0x0f8f6e), 0, 0.85)
    for (const y of [0.3, 0.85]) part(g, ball(0.06), mat(0x45e6a8, 1.8), 0.45, y, 0.51)
    for (const y of [0.3, 0.85]) part(g, box(0.6, 0.06, 0.02), mat(0x083d30), -0.2, y, 0.51)
  }),
  tag: () => make(2, (g) => {
    part(g, box(1.05, 1.35, 0.08), mat(0xffffff, 0.1), 0, 0.95)
    part(g, box(1.05, 0.3, 0.1), mat(0x7c3aed), 0, 1.48)
    part(g, ball(0.2), mat(0xf2b98a), 0, 1.02, 0.05).scale.z = 0.3
    part(g, box(0.6, 0.08, 0.1), mat(0x9ca3af), 0, 0.62, 0.02)
  }),
  gear: () => make(2.4, (g) => {
    const wheel = new T.Group()
    wheel.position.y = 1.2
    g.add(wheel)
    part(wheel, new T.TorusGeometry(0.55, 0.2, 12, 32), mat(0x8b5cf6, 0.2))
    for (let i = 0; i < 8; i += 1) part(wheel, box(0.24, 0.3, 0.3), mat(0x8b5cf6, 0.2), Math.cos(i * Math.PI / 4) * 0.84, Math.sin(i * Math.PI / 4) * 0.84, 0, 0, 0, i * Math.PI / 4)
    g.userData.tick = (time) => { wheel.rotation.z = -time * 0.7 }
  }),
}

function padlock(g, y, s = 1) {
  part(g, box(1.05 * s, 0.85 * s, 0.4 * s), mat(0xffc233, 0.2), 0, y - 0.5 * s)
  part(g, new T.TorusGeometry(0.33 * s, 0.09 * s, 10, 24, Math.PI), mat(0xcbd5e1), 0, y - 0.05 * s)
  part(g, ball(0.1 * s), mat(0x3b2a06), 0, y - 0.45 * s, 0.2 * s)
}
function paper(g, y, s = 1) {
  part(g, box(1.05 * s, 1.35 * s, 0.07 * s), mat(0xffffff, 0.15), 0, y)
  for (let i = 0; i < 4; i += 1) part(g, box((i === 3 ? 0.4 : 0.72) * s, 0.07 * s, 0.04 * s), mat(i ? 0x8f86c9 : 0x7c3aed), (i === 3 ? -0.16 : 0) * s, y + (0.4 - i * 0.24) * s, 0.04 * s)
}
function usb(g, y, s = 1) {
  part(g, box(1.1 * s, 0.34 * s, 0.5 * s), mat(0xe11d48, 0.15), 0, y, 0, 0, 0.5)
  part(g, box(0.45 * s, 0.24 * s, 0.36 * s), mat(0xcbd5e1), 0.66 * s, y, -0.36 * s, 0, 0.5)
}
function virus(g, y, r) {
  const core = new T.Group()
  core.position.y = y
  g.add(core)
  const skin = mat(0xff3b6b, 0.35)
  part(core, ball(r), skin)
  for (const [x, yy, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0], [0.5, 0.5, -0.7], [-0.5, -0.5, -0.7]]) {
    part(core, ball(r * 0.2), skin, x * r * 1.28, yy * r * 1.28, z * r * 1.28)
    const spike = part(core, tube(r * 0.07, r * 0.1, r * 0.5, 8), skin, x * r, yy * r, z * r)
    spike.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, yy, z).normalize())
  }
  for (const x of [-0.32, 0.32]) {
    part(core, ball(r * 0.2), mat(0xffffff, 0.3), x * r, r * 0.15, r * 0.85)
    part(core, ball(r * 0.1), mat(0x1b0b14), x * r, r * 0.12, r * 1.03)
  }
  g.userData.tick = (time) => { core.rotation.y = Math.sin(time * 2) * 0.5; core.rotation.z = Math.sin(time * 1.5) * 0.25; core.scale.setScalar(1 + Math.sin(time * 5) * 0.05) }
}
function money(g, y, s) {
  part(g, ball(0.62 * s), mat(0x15803d, 0.2), 0, y).scale.y = 0.9
  part(g, new T.ConeGeometry(0.3 * s, 0.4 * s, 14), mat(0x15803d, 0.2), 0, y + 0.72 * s, 0, Math.PI)
  part(g, tube(0.26 * s, 0.26 * s, 0.06 * s), mat(0xffd166, 0.7), 0, y, 0.58 * s, Math.PI / 2)
}

// The small things that fly from one place to another.
export const ITEMS = {
  packet: () => make(0, (g) => part(g, box(0.4, 0.4, 0.4), mat(0x38bdf8, 0.7))),
  good: () => make(0, (g) => part(g, box(0.4, 0.4, 0.4), mat(0x45e6a8, 0.7))),
  evil: () => make(0, (g) => part(g, box(0.4, 0.4, 0.4), mat(0xff3b5c, 0.9))),
  mail: () => make(0, (g) => envelope(g, 0xffffff, 0x7c3aed)),
  trap: () => make(0, (g) => envelope(g, 0xffd5dc, 0xff3b5c)),
  file: () => make(0, (g) => paper(g, 0, 0.6)),
  cipher: () => make(0, (g) => { paper(g, 0, 0.6); const lock = new T.Group(); lock.position.set(0.12, -0.12, 0.2); g.add(lock); padlock(lock, 0.3, 0.55) }),
  lock: () => make(0, (g) => padlock(g, 0.25, 0.6)),
  virus: () => make(0, (g) => virus(g, 0, 0.27)),
  usb: () => make(0, (g) => usb(g, 0, 0.7)),
  money: () => make(0, (g) => money(g, 0, 0.55)),
  key: () => make(0, (g) => {
    const gold = mat(0xffd166, 0.5)
    part(g, new T.TorusGeometry(0.17, 0.06, 10, 24), gold, -0.25)
    part(g, box(0.55, 0.1, 0.08), gold, 0.2)
    for (const x of [0.28, 0.43]) part(g, box(0.07, 0.17, 0.08), gold, x, -0.11)
  }),
  eye: () => make(0, (g) => {
    part(g, ball(0.28), mat(0xffffff, 0.3))
    part(g, ball(0.15), mat(0xa855f7, 0.7), 0, 0, 0.17)
    part(g, ball(0.08), mat(0x120c20), 0, 0, 0.28)
  }),
  patch: () => make(0, (g) => {
    for (const turn of [0.78, -0.78]) part(g, new T.CapsuleGeometry(0.13, 0.5, 4, 12), mat(0x45e6a8, 0.5), 0, 0, 0, 0, 0, turn)
  }),
  alert: () => make(0, (g) => {
    part(g, new T.ConeGeometry(0.34, 0.55, 3), mat(0xffc233, 0.6), 0, 0, 0, 0, Math.PI)
    part(g, box(0.06, 0.2, 0.05), mat(0x2b1d07), 0, 0, 0.17)
  }),
}
function envelope(g, color, seal) {
  part(g, box(0.72, 0.48, 0.1), mat(color, 0.2))
  part(g, tube(0.34, 0.34, 0.03, 3), mat(seal, 0.4), 0, 0.09, 0.055, Math.PI / 2, 0, 0).scale.set(1, 1, 0.55)
}
