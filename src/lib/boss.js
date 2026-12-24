import { useEffect, useState } from 'react'
import { lecturerSpace } from './rpc'
import { REWARDS_CHANGED } from './rewards'

const FILE = 'supabase/class_boss.sql'
const EVERY = 20000 // classmates hit the boss too, so the page looks again every 20 seconds

// The boss of the class that a student learns in now, or of the class that a lecturer chose.
export const fetchBoss = (classId) => lecturerSpace('class_boss', classId ? { p_class: classId } : {}, FILE)
export const saveBossLevel = (classId, level) => lecturerSpace('set_boss_level', { p_class: classId, p_level: level }, FILE)

// classId: undefined for a student, '' while a lecturer has no class yet. Answers { boss, error, reload }.
export function useBoss(classId) {
  const [state, setState] = useState({})
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (classId === '') return undefined
    let mounted = true
    const look = () => {
      if (document.hidden) return
      fetchBoss(classId).then(({ data, error }) => {
        // After the first time, a lost connection leaves the last boss on the page.
        if (mounted) setState((old) => (error && old.boss && old.classId === classId ? old : { classId, boss: data, error }))
      })
    }
    look()
    const timer = setInterval(look, EVERY)
    window.addEventListener(REWARDS_CHANGED, look)
    document.addEventListener('visibilitychange', look)
    return () => {
      mounted = false
      clearInterval(timer)
      window.removeEventListener(REWARDS_CHANGED, look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [classId, round])

  return { ...(state.classId === classId ? state : {}), reload: () => setRound((now) => now + 1) }
}

export const healthLeft = ({ health, damage, won_at: won }) => (won ? 0 : Math.max(0, health - damage))
