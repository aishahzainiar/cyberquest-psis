// The state of a workspace before the student does anything, by the type of the workspace.
const START = {
  access: ({ rows, columns, start }) => rows.flatMap((row) => columns.map((column) =>
    [`cell:${row.id}:${column.id}`, start[row.id]?.includes(column.id) ? 'yes' : 'no'])),
  board: ({ items }) => items.map((item) => [`place:${item.id}`, '']),
  mail: ({ mails }) => mails.map((mail) => [`mail:${mail.id}`, '']),
  settings: ({ groups }) => groups.flatMap((group) => group.items.map((item) => [`set:${item.id}`, item.value])),
  steps: ({ sets }) => sets.map((set) => [`order:${set.id}`, set.items.map((item) => item.id).join(',')]),
  risk: ({ risks }) => risks.flatMap(({ id }) => ['likelihood', 'impact', 'score', 'treat'].map((name) => [`${name}:${id}`, ''])),
}

export const startOf = (world) => Object.fromEntries(START[world.workspace](world))

export const riskColor = (score) => (!score ? '' : score >= 15 ? 'high' : score >= 6 ? 'middle' : 'low')

// What a student reads in one of these workspaces, without ids and addresses.
const NOT_TEXT = new Set(['workspace', 'start', 'value', 'needs', 'address', 'link', 'file'])
export const deskTexts = (world) => (world?.workspace in START
  ? JSON.parse(JSON.stringify(world, (key, value) => (NOT_TEXT.has(key) ? undefined : value)))
  : null)
