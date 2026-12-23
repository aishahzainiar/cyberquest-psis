import { simulationAfter } from '../notes/formats'

// The slides of a topic: an introduction and a slide for each note, with 3D simulations and pop quizzes between them.
export function makeSlides(notes, quizzes) {
  return notes.flatMap((note, index) => {
    const isLastWithOrder = notes[index + 1]?.note_order !== note.note_order
    const quiz = isLastWithOrder && quizzes?.find((item) => item.after_note === note.note_order)
    const sim = simulationAfter(note)
    return [
      { id: `intro-${note.id}`, intro: note, part: index + 1 },
      { id: note.id, note },
      ...(sim ? [{ id: `sim-${note.id}`, sim }] : []),
      ...(quiz ? [{ id: quiz.id, quiz }] : []),
    ]
  })
}

// The place where a student stopped is kept on this device.
export function loadPlace(key, slideCount) {
  try {
    const { index, furthest } = JSON.parse(localStorage.getItem(key))
    if (index >= 0 && index <= furthest && furthest < slideCount) return { index, furthest }
  } catch {
    // Nothing saved yet, or storage is blocked.
  }
  return { index: 0, furthest: 0 }
}

export function savePlace(key, place) {
  try {
    localStorage.setItem(key, JSON.stringify(place))
  } catch {
    // The slides still work without it.
  }
}
