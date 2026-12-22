import { useCallback, useRef } from 'react'

// Remembers what a student did in a simulator, for tasks that are checked by looking at the work.
export function useWork(onState) {
  const all = useRef({})
  return useCallback((changes) => {
    all.current = { ...all.current, ...changes }
    onState(all.current)
  }, [onState])
}
