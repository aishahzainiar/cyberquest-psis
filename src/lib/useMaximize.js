import { useEffect, useState } from 'react'

// Lets part of a page fill the screen. It also asks the browser for full screen;
// where that is not supported (such as iPhone), it fills the browser window.
export function useMaximize() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    if (!maximized) return
    const close = () => setMaximized(false)
    const onFullscreenChange = () => { if (!document.fullscreenElement) close() }
    const onKeyDown = (event) => { if (event.key === 'Escape') close() }

    document.body.style.overflow = 'hidden'
    document.documentElement.requestFullscreen?.().catch(() => {})
    document.addEventListener('fullscreenchange', onFullscreenChange)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      document.removeEventListener('keydown', onKeyDown)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [maximized])

  return [maximized, setMaximized]
}
