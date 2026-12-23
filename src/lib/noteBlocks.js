// Splits the plain text of a note into blocks for a slide:
//   { text }          a paragraph or list that is always visible
//   { title, body }   a card of its format (see src/notes/formats.js)
// A blank line separates blocks. A block with a heading on its first line
// becomes a card, and so does each "• Label: details" line of a list.
export function splitNote(content) {
  return (content ?? '').trim().split(/\r?\n\s*\r?\n/).filter(Boolean).flatMap((block) => {
    const lines = block.split(/\r?\n/)
    if (lines[0].startsWith('•')) {
      const items = lines.map((line) => line.match(/^•\s*([^:]{1,60}):\s+(.+)$/))
      return items.every(Boolean)
        ? items.map(([, title, body]) => ({ title, body }))
        : [{ text: block }]
    }
    if (lines.length === 1) return [{ text: block }]
    return [{ title: lines[0], body: lines.slice(1).join('\n') }]
  })
}
