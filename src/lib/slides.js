// The slides of a topic: an introduction and a slide for each note, with pop quizzes between them.
export function makeSlides(notes, quizzes) {
  return notes.flatMap((note, index) => {
    const isLastWithOrder = notes[index + 1]?.note_order !== note.note_order
    const quiz = isLastWithOrder && quizzes?.find((item) => item.after_note === note.note_order)
    return [
      { id: `intro-${note.id}`, intro: note, part: index + 1 },
      { id: note.id, note },
      ...(quiz ? [{ id: quiz.id, quiz }] : []),
    ]
  })
}

// The place where a student stopped is kept on this device.
export function loadPlace(key, slideCount) {
  try {
    const { index, furthest } = JSON.parse(localStorage.getItem(key))
    // There may be fewer slides than on the last visit.
    const last = slideCount - 1
    if (index >= 0 && index <= furthest) return { index: Math.min(index, last), furthest: Math.min(furthest, last) }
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
