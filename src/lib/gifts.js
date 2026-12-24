import { useCallback, useEffect, useState } from 'react'
import { lecturerSpace } from './rpc'
import { REWARDS_CHANGED } from './rewards'

// Daily missions, mystery chests and the certificate: supabase/hero_rewards.sql.
const call = (name, values) => lecturerSpace(name, values, 'supabase/hero_rewards.sql')
export const openChest = (id) => call('open_hero_chest', { p_chest: id })

// Answers { gifts, error, reload }. It looks again when the student comes back to this tab or earns XP.
export function useGifts() {
  const [state, setState] = useState({})
  const reload = useCallback(async () => {
    const { data, error } = await call('hero_rewards')
    setState((old) => (error && old.gifts ? old : { gifts: data, error }))
  }, [])

  useEffect(() => {
    const look = () => { if (!document.hidden) reload() }
    look()
    window.addEventListener(REWARDS_CHANGED, look)
    document.addEventListener('visibilitychange', look)
    return () => {
      window.removeEventListener(REWARDS_CHANGED, look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [reload])

  return { ...state, reload }
}

// What to do for a mission of the day, and where.
export function describeGoal({ goal, needed }) {
  switch (goal) {
    case 'notes': return { picture: '📖', text: 'Read one subtopic', hint: 'A subtopic that you finished before counts too.', path: '/student/class' }
    case 'labs': return { picture: '🧪', text: 'Do one Cyber Lab', hint: 'A lab that you finished before counts too.', path: '/student/labs' }
    case 'games': return { picture: '🎮', text: needed === 1 ? 'Finish one Cyber Game' : `Finish ${needed} Cyber Games`, hint: 'Any game, also one that you played before.', path: '/student/games' }
    case 'practice': return { picture: '🧩', text: `Answer ${needed} questions in Quiz Games`, hint: 'Every answer counts, also a wrong one.', path: '/student/quiz-games' }
    default: return { picture: '🎯', text: `Finish ${needed} different activities`, hint: 'Subtopics, labs, games, quizzes: anything counts!', path: '/student/class' }
  }
}
