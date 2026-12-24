import * as T from 'three'

// The small 3D pictures (demos and heroes) share one 3D renderer, because a browser allows only a few.
// Every show has its own canvas, gets its picture from the renderer, and rests while it is not on the screen.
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

// show: { canvas, world, camera, draw(gap, aspect) }. Answers a function that ends the show and cleans its world.
export function joinStudio(show) {
  studio ??= openStudio()
  Object.assign(show, { pen: show.canvas.getContext('2d'), awake: false })
  studio.shows.add(show)
  const watcher = new IntersectionObserver((entries) => { show.awake = entries.at(-1).isIntersecting })
  watcher.observe(show.canvas)
  return () => {
    watcher.disconnect()
    show.world.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); object.shadow?.dispose() })
    studio.shows.delete(show)
    if (studio.shows.size) return
    studio.close()
    studio = null
  }
}
