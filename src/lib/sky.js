import { useSyncExternalStore } from 'react'

// The moving background: on, unless somebody switched it off or the device asks for less movement.
const KEY = 'cyberquest-sky'
const listeners = new Set()
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
calm.addEventListener('change', () => listeners.forEach((listener) => listener()))

let choice = null
try { choice = localStorage.getItem(KEY) } catch { /* the choice lasts until the page is closed */ }

const isOn = () => (choice ? choice === 'on' : !calm.matches)

export function setSky(on) {
  choice = on ? 'on' : 'off'
  try { localStorage.setItem(KEY, choice) } catch { /* see above */ }
  listeners.forEach((listener) => listener())
}

export const useSky = () => useSyncExternalStore((listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}, isOn)

const COLORS = ['255,255,255', '255,255,255', '201,174,255', '255,209,102', '69,230,168', '103,245,255']
const LINK = 165 // pixels between two points of the network
const some = (from, to) => from + Math.random() * (to - from)

// Stars that twinkle, a network of light points and a shooting star now and then.
// Returns the function that stops it.
export function startSky(canvas) {
  const pen = canvas.getContext('2d')
  let width = 0
  let height = 0
  let stars = []
  let points = []
  let comet = null
  let nextComet = 2500
  const mouse = { x: 0, y: 0 }
  const view = { x: 0, y: 0 } // follows the mouse and the page slowly

  function resize() {
    const dense = Math.min(window.devicePixelRatio, 1.5)
    if (width === window.innerWidth && Math.abs(height - window.innerHeight) < 120 && height >= window.innerHeight) return // the bar of a phone browser
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = width * dense
    canvas.height = height * dense
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    pen.setTransform(dense, 0, 0, dense, 0, 0)
    const area = width * height
    stars = Array.from({ length: Math.min(260, Math.round(area / 6500)) }, () => {
      const depth = some(0.2, 1)
      return { x: some(0, width), y: some(0, height), depth, size: depth * 1.7, color: COLORS[Math.floor(some(0, COLORS.length))], turn: some(0, 6.3), pace: some(0.6, 2) }
    })
    points = Array.from({ length: Math.min(56, Math.round(area / 24000)) }, () => ({ x: some(0, width), y: some(0, height), dx: some(-14, 14), dy: some(-14, 14) }))
  }

  const wrap = (value, size) => ((value % size) + size) % size

  function draw(ms, gap) {
    pen.clearRect(0, 0, width, height)
    view.x += (mouse.x * 26 - view.x) * 0.05
    view.y += (mouse.y * 26 + window.scrollY * 0.12 - view.y) * 0.08

    for (const star of stars) {
      star.x -= star.depth * 7 * gap
      const x = wrap(star.x - view.x * star.depth, width)
      const y = wrap(star.y - view.y * star.depth, height)
      const light = 0.45 + 0.45 * Math.sin((ms / 1000) * star.pace + star.turn)
      pen.fillStyle = `rgba(${star.color},${(0.25 + light * 0.75) * (0.4 + star.depth * 0.6)})`
      pen.beginPath()
      pen.arc(x, y, star.size, 0, 6.3)
      pen.fill()
    }

    for (const point of points) {
      point.x = wrap(point.x + point.dx * gap, width)
      point.y = wrap(point.y + point.dy * gap, height)
    }
    pen.lineWidth = 1
    points.forEach((a, i) => {
      for (let k = i + 1; k < points.length; k += 1) {
        const far = Math.hypot(a.x - points[k].x, a.y - points[k].y)
        if (far > LINK) continue
        pen.strokeStyle = `rgba(139,108,255,${(1 - far / LINK) * 0.7})`
        pen.beginPath()
        pen.moveTo(a.x, a.y)
        pen.lineTo(points[k].x, points[k].y)
        pen.stroke()
      }
      pen.fillStyle = 'rgba(69,230,168,.85)'
      pen.fillRect(a.x - 2, a.y - 2, 4, 4)
    })

    nextComet -= gap * 1000
    if (nextComet <= 0 && !comet) {
      comet = { x: some(width * 0.25, width * 1.1), y: some(-40, height * 0.35), life: 1 }
      nextComet = some(5000, 11000)
    }
    if (comet) {
      comet.x -= 620 * gap
      comet.y += 310 * gap
      comet.life -= gap * 0.75
      if (comet.life <= 0) comet = null
      else {
        const tail = pen.createLinearGradient(comet.x, comet.y, comet.x + 150, comet.y - 75)
        tail.addColorStop(0, `rgba(255,255,255,${comet.life})`)
        tail.addColorStop(1, 'rgba(139,92,246,0)')
        pen.strokeStyle = tail
        pen.lineWidth = 2.4
        pen.beginPath()
        pen.moveTo(comet.x, comet.y)
        pen.lineTo(comet.x + 150, comet.y - 75)
        pen.stroke()
      }
    }
  }

  // 30 pictures a second are enough. It rests while a 3D picture or a full screen needs the power.
  let last = 0
  let busy = false
  let checked = 0
  let request = 0
  function frame(ms) {
    request = requestAnimationFrame(frame)
    if (ms - checked > 700) {
      checked = ms
      busy = Boolean(document.querySelector('.arena, .sim3d, .maximized'))
    }
    if (busy || ms - last < 31) return
    const gap = Math.min(0.1, (ms - last) / 1000)
    last = ms
    draw(ms, gap)
  }
  const move = ({ clientX, clientY }) => Object.assign(mouse, { x: clientX / width - 0.5, y: clientY / height - 0.5 })

  resize()
  request = requestAnimationFrame(frame) // the browser stops this while the page is hidden
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', move, { passive: true })
  return () => {
    cancelAnimationFrame(request)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', move)
  }
}
