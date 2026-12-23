import { addWords } from '../lang'
import { SCENES } from './list'

const CHAPTERS = {
  1: () => import('./chapter1'),
  2: () => import('./chapter2'),
  3: () => import('./chapter3'),
  4: () => import('./chapter4'),
  5: () => import('./chapter5'),
}

// The steps of a simulation, in English. Its Malay goes to the dictionary of the website.
export async function loadScene(id) {
  const info = SCENES.find((scene) => scene.id === id)
  if (!info) return null
  const { cast, steps, defend } = (await CHAPTERS[info.subtopic[0]]()).default[id]
  const words = []
  const english = (text) => {
    const pair = text.split(' | ')
    words.push(pair)
    return pair[0]
  }
  const scene = {
    ...info,
    cast: Object.fromEntries(Object.entries(cast).map(([key, [model, x, z, name]]) => [key, [model, x, z, english(name)]])),
    steps: steps.map(([level, title, text, log, action]) => ({
      ...action,
      level,
      title: english(title),
      text: english(text),
      log: english(log),
      say: action.say && Object.fromEntries(Object.entries(action.say).map(([key, words]) => [key, english(words)])),
    })),
    defend: defend.map(english),
  }
  addWords(words)
  return scene
}
