// The data of a Quiz Game question as texts that an admin can edit, and back.
const join = (list) => (list ?? []).join('\n')
const joinPairs = (list) => join(list?.map(([left, right]) => `${left} = ${right}`))

export function practiceForm(data) {
  const options = (data.options ?? ['', '', '', '']).map((text, i) => ({ id: 'ABCDEFGH'[i], text }))
  return {
    options, correct: options[Number(data.answer) || 0]?.id ?? 'A', value: data.answer !== false,
    pairs: joinPairs(data.pairs), clues: joinPairs(data.clues),
    boxes: joinPairs(data.boxes?.flatMap((box) => box.items.map((item) => [box.name, item]))),
    steps: join(data.items), text: data.text ?? '', extra: join(data.extra), word: data.word ?? '',
    right: join(data.right), wrong: join(data.wrong),
  }
}

function lines(text, least, what) {
  const list = text.split('\n').map((line) => line.trim()).filter(Boolean)
  if (list.length < least) throw new Error(`Please write at least ${least} ${what}.`)
  return list
}

function different(list, what) {
  if (new Set(list).size !== list.length) throw new Error(`Two ${what} are the same. Every one must be different.`)
  return list
}

function pairs(text, least, what) {
  return lines(text, least, what).map((line) => {
    const place = line.indexOf('=')
    const pair = [line.slice(0, place).trim(), line.slice(place + 1).trim()]
    if (place < 0 || !pair[0] || !pair[1]) throw new Error(`Please write two parts with = between them: ${line}`)
    return pair
  })
}

function capitals(text, most) {
  const word = text.trim().toUpperCase()
  if (!/^[A-Z]+$/.test(word) || word.length < 3 || word.length > most) throw new Error(`Use one word with 3 to ${most} letters and no spaces: ${text}`)
  return word
}

export function practiceData(form) {
  switch (form.style) {
    case 'choice': {
      const options = different(form.options.map((item) => item.text.trim()), 'answers')
      if (options.some((text) => !text)) throw new Error('Some answers are empty.')
      const answer = form.options.findIndex((item) => item.id === form.correct)
      if (answer < 0) throw new Error('Please mark the right answer.')
      return { options, answer }
    }
    case 'truefalse': return { answer: form.value }
    case 'match': {
      const list = pairs(form.pairs, 2, 'pairs')
      different(list.map((pair) => pair[0]), 'left parts')
      different(list.map((pair) => pair[1]), 'right parts')
      return { pairs: list }
    }
    case 'sort': {
      const list = pairs(form.boxes, 2, 'cards')
      different(list.map((pair) => pair[1]), 'cards')
      const names = [...new Set(list.map((pair) => pair[0]))]
      if (names.length < 2) throw new Error('Please use at least 2 different boxes.')
      if (names.some((name) => name.includes('>'))) throw new Error('A box name cannot have the sign >.')
      return { boxes: names.map((name) => ({ name, items: list.filter((pair) => pair[0] === name).map((pair) => pair[1]) })) }
    }
    case 'blanks': {
      const words = [...form.text.matchAll(/\[([^\]]+)\]/g)].map((found) => found[1])
      if (words.length === 0) throw new Error('Please put at least one missing word in [square brackets].')
      const extra = lines(form.extra, 0, 'words')
      different([...words, ...extra], 'words')
      return { text: form.text.trim(), extra }
    }
    case 'order': return { items: different(lines(form.steps, 3, 'steps'), 'steps') }
    case 'scramble': return { word: capitals(form.word, 14) }
    case 'pick': {
      const right = lines(form.right, 1, 'right card')
      const wrong = lines(form.wrong, 1, 'wrong card')
      different([...right, ...wrong], 'cards')
      return { right, wrong }
    }
    default: {
      const clues = pairs(form.clues, 2, 'words').map(([clue, word]) => [clue, capitals(word, 10)])
      if (clues.length > 8) throw new Error('Please use 8 words or fewer.')
      different(clues.map((clue) => clue[0]), 'clues')
      different(clues.map((clue) => clue[1]), 'words')
      return { clues }
    }
  }
}
