import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { playSound } from './sound'

// Keeps a live room up to date by asking the database every few seconds.
// name is the function that gives the state of the room. act() runs any function of
// the room and shows its new state, so an older answer on its way is ignored.
export function useRoom(name, roomId, every) {
  const [state, setState] = useState(null)
  const [deadline, setDeadline] = useState(0)
  const [offline, setOffline] = useState(false)
  const actions = useRef(0) // goes up at the start and at the end of an action

  const show = useCallback((next) => {
    setState(next)
    setDeadline(Date.now() + (next.seconds_left ?? 0) * 1000)
  }, [])

  const over = state?.status === 'ended' || state?.status === 'closed'
  useEffect(() => {
    if (over) return
    let mounted = true
    let timer
    async function load() {
      const before = actions.current
      const { data, error } = await supabase.rpc(name, { p_room: roomId })
      if (!mounted) return
      setOffline(Boolean(error))
      if (!error && before === actions.current && before % 2 === 0) show(data)
      timer = setTimeout(load, data?.homework ? 15000 : every) // homework is not in a hurry
    }
    load()
    return () => { mounted = false; clearTimeout(timer) }
  }, [name, roomId, every, over, show])

  const act = useCallback(async (action, args) => {
    actions.current += 1
    const { data, error } = await supabase.rpc(action, { p_room: roomId, ...args })
    actions.current += 1
    if (!error) show(data.state ?? data)
    return { data, error }
  }, [roomId, show])

  return { state, deadline, offline, act }
}

// What the host and the students hear when a room changes. Not when the page opens.
export function useRoomSounds(state) {
  const old = useRef(null)
  useEffect(() => {
    const before = old.current
    old.current = state
    if (!before || !state || before === state) return
    if (before.status !== state.status) {
      if (state.status === 'playing') playSound('start')
      if (state.status === 'ended') playSound('win')
    } else if (state.status === 'lobby' && state.players?.length > before.players?.length) playSound('pop')
    else if (state.news && state.news.id !== before.news?.id) playSound('alarm')
  }, [state])
}
