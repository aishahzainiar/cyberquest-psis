import { useRef, useState } from 'react'

// Dragging with a mouse, finger or pen. onDrop gets the dragged id and the value of the
// data-drop attribute under the pointer, or null. A press without a move stays a normal click.
export function useDrag(onDrop) {
  const [drag, setDrag] = useState(null) // { id, x, y }
  const start = useRef(null)
  const dragged = useRef(false)

  const end = () => {
    start.current = null
    setDrag(null)
  }

  return {
    dragging: drag?.id,
    // Spread these on the button that can be dragged.
    handlers: (id, onClick) => ({
      onPointerDown(event) {
        if (event.button !== 0) return
        start.current = { id, x: event.clientX, y: event.clientY }
        dragged.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
      },
      onPointerMove(event) {
        if (start.current?.id !== id) return
        const x = event.clientX - start.current.x
        const y = event.clientY - start.current.y
        if (!dragged.current && Math.hypot(x, y) < 8) return
        dragged.current = true
        setDrag({ id, x, y })
      },
      onPointerUp(event) {
        if (start.current?.id === id && dragged.current) {
          const place = document.elementsFromPoint(event.clientX, event.clientY).find((element) => element.dataset.drop !== undefined)
          onDrop(id, place ? place.dataset.drop : null)
        }
        end()
      },
      onPointerCancel: end,
      onClick() {
        if (dragged.current) dragged.current = false
        else onClick()
      },
      style: drag?.id === id ? { transform: `translate(${drag.x}px, ${drag.y}px)`, zIndex: 5, position: 'relative' } : undefined,
    }),
  }
}
