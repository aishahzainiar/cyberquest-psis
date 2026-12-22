// The light puzzle of Signal Summit. Cells are { c, r }: column and row from 0.
export const COLS = 6
export const ROWS = 5

const cellKey = (c, r) => r * COLS + c

// Follows the light from the source, which always shines to the right.
// A mirror with slash: true looks like "/", otherwise like "\".
export function traceBeam({ source, mirrors, targets, trees }) {
  const things = new Map()
  for (const mirror of mirrors) things.set(cellKey(mirror.c, mirror.r), { mirror })
  for (const target of targets) things.set(cellKey(target.c, target.r), { hit: target.id })
  for (const tree of trees) things.set(cellKey(tree.c, tree.r), { hit: null })
  things.set(cellKey(source.c, source.r), { hit: null })

  let { c, r } = source
  let [dc, dr] = [1, 0]
  const points = [[c, r]]

  for (;;) {
    c += dc
    r += dr
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) {
      points.push([c - dc / 2, r - dr / 2]) // stops at the edge of the island
      return { points, hit: null }
    }
    const thing = things.get(cellKey(c, r))
    if (!thing) continue
    points.push([c, r])
    if (!thing.mirror) return { points, hit: thing.hit }
    ;[dc, dr] = thing.mirror.slash ? [-dr, -dc] : [dr, dc]
  }
}

function shuffled(items) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

// Every way to turn the mirrors, with how many turns it takes.
function allTurns(mirrors) {
  return Array.from({ length: 2 ** mirrors.length }, (_, mask) => ({
    mirrors: mirrors.map((mirror, i) => ({ ...mirror, slash: mirror.slash !== Boolean(mask & (1 << i)) })),
    turns: mask.toString(2).replaceAll('0', '').length,
  }))
}

// The fewest turns that bring the light to each target.
export function fewestTurns(level) {
  const best = {}
  for (const { mirrors, turns } of allTurns(level.mirrors)) {
    const { hit } = traceBeam({ ...level, mirrors })
    if (hit && !(best[hit] <= turns)) best[hit] = turns
  }
  return best
}

// The cells that the light passes, between the corners of its path.
function litCells({ points }) {
  const cells = new Set()
  for (let i = 1; i < points.length; i++) {
    let [c, r] = points[i - 1]
    const [endC, endR] = points[i]
    const [dc, dr] = [Math.sign(endC - c), Math.sign(endR - r)]
    while (Math.abs(endC - c) + Math.abs(endR - r) >= 1) {
      c += dc
      r += dr
      cells.add(cellKey(c, r))
    }
  }
  return cells
}

// Makes a random puzzle in which the light can reach every target, but reaches none at the start.
export function makeLevel({ ids, mirrorCount, treeCount, minTurns }) {
  for (let attempt = 1; ; attempt++) {
    const source = { c: 0, r: Math.floor(Math.random() * ROWS) }
    const cells = shuffled(Array.from({ length: COLS * ROWS }, (_, i) => ({ c: i % COLS, r: Math.floor(i / COLS) })))
      .filter((cell) => cell.c !== source.c || cell.r !== source.r)

    // Each mirror shares a row or column with an earlier one, so that the light can travel between them.
    const mirrors = []
    while (mirrors.length < mirrorCount) {
      const from = mirrors.length ? mirrors[Math.floor(Math.random() * mirrors.length)] : null
      const next = cells.findIndex(({ c, r }) => (from ? c === from.c || r === from.r : r === source.r))
      if (next < 0) break
      mirrors.push({ ...cells.splice(next, 1)[0], slash: Math.random() < 0.5 })
    }
    const trees = cells.splice(0, treeCount)
    const empty = { source, mirrors, trees, targets: [] }

    // People stand where the light can go, but does not go yet.
    const reachable = new Set(allTurns(mirrors).flatMap((option) => [...litCells(traceBeam({ ...empty, mirrors: option.mirrors }))]))
    const litNow = litCells(traceBeam(empty))
    const places = cells.filter(({ c, r }) => reachable.has(cellKey(c, r)) && !litNow.has(cellKey(c, r)))
    if (places.length < ids.length) continue

    const level = { ...empty, targets: ids.map((id, i) => ({ ...places[i], id })) }
    const turns = fewestTurns(level)
    if (!ids.every((id) => turns[id])) continue

    // Hard puzzles are rare, so accept an easier one after many attempts.
    if (Math.max(...Object.values(turns)) < minTurns && attempt <= 200) continue

    // The hacker is the easiest one to hit by accident.
    const fromHardest = [...level.targets].sort((a, b) => turns[b.id] - turns[a.id])
    const [people, others] = [ids.filter((id) => id !== 'hacker'), ids.filter((id) => id === 'hacker')]
    const order = [...shuffled(people), ...others]
    return { ...level, targets: fromHardest.map((target, i) => ({ ...target, id: order[i] })) }
  }
}

const DIFFICULTY = [
  { mirrorCount: 4, treeCount: 1, minTurns: 1 },
  { mirrorCount: 4, treeCount: 2, minTurns: 1 },
  { mirrorCount: 5, treeCount: 2, minTurns: 2 },
  { mirrorCount: 5, treeCount: 2, minTurns: 2 },
  { mirrorCount: 6, treeCount: 2, minTurns: 2 },
  { mirrorCount: 6, treeCount: 3, minTurns: 2 },
  { mirrorCount: 7, treeCount: 3, minTurns: 3 },
  { mirrorCount: 7, treeCount: 3, minTurns: 3 },
]
const HACKER_FROM = 3 // the hacker joins on the fourth level

export const LEVEL_COUNT = DIFFICULTY.length

// Makes one puzzle for each message of a game.
export function makeLevels(messages) {
  return messages.map((message, index) => ({
    message,
    ...makeLevel({
      ...DIFFICULTY[index],
      ids: index >= HACKER_FROM ? [...message.options, 'hacker'] : message.options,
    }),
  }))
}
