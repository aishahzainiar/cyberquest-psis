// Loaded only when a game starts, because 3D is a big part of the website.
const FILES = {
  aim: () => import('./aim'),
  run: () => import('./run'),
  sort: () => import('./sort'),
  guard: () => import('./guard'),
  cannon: () => import('./cannon'),
  stack: () => import('./stack'),
  battle: () => import('./battle'),
  bridge: () => import('./bridge'),
  claw: () => import('./claw'),
}

export async function startEngine(name, host, level, { options, onEvent, onTap, place }) {
  const [{ createSpace }, { default: build }] = await Promise.all([import('./space'), FILES[name]()])
  if (!host.isConnected) return null
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const space = createSpace(host, { calm, onTap })
  const game = build(space, level, { ...options, onEvent })
  space.run(game, place)
  return {
    update: game.update,
    command: game.command,
    dispose() {
      game.dispose?.()
      space.dispose()
    },
  }
}
