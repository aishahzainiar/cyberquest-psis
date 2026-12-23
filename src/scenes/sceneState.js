// What a simulation looks like at a step. It is worked out from the first step each time,
// so going back is the same as going forward.
//
// A step may have:
//   look  the only ids in the picture (everything that is shown, if there is none)
//   show, hide, move { id: [x, z] }      at the start of the step
//   send  [[from, to, item, turn, count]]  things that fly; turn 1 waits for turn 0
//   set { id: state }, say { id: text }, tunnel [[a, b]], then { show, hide, move }   when they have arrived
// States: normal, bad, safe, guard (in a dome), scan, off, open.

const TURN = 1.5 // seconds for one flight
const LEAD = 0.7 // seconds before the first one

export const turnsOf = (step) => Math.max(0, ...(step.send ?? []).map(([, , , turn = 0]) => turn + 1))
export const settleTime = (step) => LEAD + turnsOf(step) * TURN
export const flightAt = (step, index, time) => {
  const [, , , turn = 0] = step.send[index]
  return (time - LEAD - turn * TURN) / TURN
}

function put(nodes, { show = [], hide = [], move = {} }) {
  for (const id of show) nodes[id].shown = true
  for (const id of hide) nodes[id].shown = false
  for (const [id, [x, z]] of Object.entries(move)) Object.assign(nodes[id], { x, z })
}

export function sceneAt({ cast, steps }, index, settled) {
  const nodes = {}
  for (const [id, [model, x, z, name]] of Object.entries(cast)) {
    // Hidden from the start when a step shows it later.
    const shown = !steps.some((step) => step.show?.includes(id) || step.then?.show?.includes(id))
    nodes[id] = { model, x, z, name, shown, state: 'normal' }
  }
  const tunnels = []
  steps.slice(0, index + 1).forEach((step, i) => {
    put(nodes, step)
    if (i === index && !settled) return
    for (const [id, state] of Object.entries(step.set ?? {})) nodes[id].state = state
    tunnels.push(...(step.tunnel ?? []))
    if (step.then) put(nodes, step.then)
  })
  const step = steps[index]
  const visible = Object.keys(nodes).filter((id) => nodes[id].shown)
  const look = (step.look ?? visible).filter((id) => nodes[id].shown)
  for (const id of Object.keys(nodes)) nodes[id].shown = look.includes(id)
  return { nodes, tunnels, look, says: settled ? step.say ?? {} : {} }
}
