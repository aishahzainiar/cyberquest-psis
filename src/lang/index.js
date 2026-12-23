import { useSyncExternalStore } from 'react'
import words from './malay.txt?raw'

// English and Malay. The code is written in English, and malay.txt has the Malay of every text.
// The JSX runtime beside this file translates texts when they are shown, so a page needs no extra code.
// The lessons, questions and games are in the database, and so is their Malay: a text that this file
// cannot translate is asked for there (see src/lib/contentLanguage.js). Other texts, such as names, stay as they are.

const KEY = 'cyberquest-language'
const listeners = new Set()

function saved() {
  try { return localStorage.getItem(KEY) === 'ms' ? 'ms' : 'en' } catch { return 'en' }
}

let language = saved()
document.documentElement.lang = language

export const getLanguage = () => language

export function setLanguage(next) {
  language = next
  document.documentElement.lang = next
  try { localStorage.setItem(KEY, next) } catch { /* the choice lasts until the page is closed */ }
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage)

// Malay from the database. The key of a text is the text without emoji and extra spaces.
const content = new Map()
let round = 0
let askFor = () => {}
export const onMissing = (ask) => { askFor = ask }

// pairs: { English key: Malay }. No Malay means that the text has none.
export function addContent(pairs) {
  for (const [english, malay] of Object.entries(pairs)) {
    if (malay) content.set(english, malay)
    else content.delete(english)
  }
  round += 1
  done.clear()
  listeners.forEach((listener) => listener())
}

// Changes when new Malay arrives. App uses it to show the page again.
export const useContentRound = () => useSyncExternalStore(subscribe, () => round)

// Emoji, arrows and spaces around a text are kept, so malay.txt does not need them.
const split = (text) => text.match(/^([^\p{L}\p{N}("'{[<.]*)(.*?)([^\p{L}\p{N})"'}\].!?%>]*)$/su)
const core = (text) => split(text)[2]
export const keyOf = (text) => core(text).replace(/\s+/g, ' ')

// {} is any text and {#} is a number. (s) may be there or not, and [is|are] is one of the two.
const SPECIAL = /\{#?\}|\(s\)|\[[^\]|]*\|[^\]]*\]/g
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function toPattern(english, malay) {
  let source = ''
  let end = 0
  for (const { 0: part, index } of english.matchAll(SPECIAL)) {
    source += escape(english.slice(end, index))
    if (part === '{}') source += '(.+?)'
    else if (part === '{#}') source += '([\\d.,]+)'
    else if (part === '(s)') source += 's?'
    else source += `(?:${part.slice(1, -1).split('|').map(escape).join('|')})`
    end = index + part.length
  }
  return { test: new RegExp(`^${source}${escape(english.slice(end))}$`, 'isu'), malay, size: english.replace(SPECIAL, '').length }
}

const exact = new Map()
const lowercase = new Map()
const patterns = []
for (const line of words.split(/\r?\n/)) {
  const [english, malay] = line.split(' => ').map((side) => side?.trim())
  if (!malay || line.startsWith('#')) continue
  if (english.replace(SPECIAL, '') !== english) patterns.push(toPattern(core(english), core(malay)))
  else {
    exact.set(core(english), core(malay))
    lowercase.set(core(english).toLowerCase(), core(malay))
  }
}
// More words for malay.txt from a part of the website that loads later: [[English, Malay]].
export function addWords(pairs) {
  for (const [english, malay] of pairs) exact.set(keyOf(english), core(malay))
  done.clear()
}

patterns.sort((a, b) => b.size - a.size) // the most precise one first

// True when the last text of find() needed no name or sentence: "3 of 5" is not asked for in the database.
let settled = false

function find(text) {
  settled = false
  const same = exact.get(text) ?? lowercase.get(text.toLowerCase())
  if (same !== undefined) return same
  for (const { test, malay } of patterns) {
    const parts = text.match(test)
    if (parts) {
      let next = 1
      const onlyNumbers = parts.length > 1 && parts.slice(1).every((part) => !/\p{L}{2}/u.test(part))
      // {1} and {2} are used when Malay needs another order.
      const result = malay.replace(/\{(\d?)#?\}/g, (_, place) => toMalay(parts[place ? Number(place) : next++]))
      settled = onlyNumbers
      return result
    }
  }
  return null
}

const done = new Map()

// The Malay of malay.txt for exactly this text, if there is one.
export const wordOf = (text) => exact.get(keyOf(text)) ?? lowercase.get(keyOf(text).toLowerCase())

function toMalay(text) {
  if (!/\p{L}{2}/u.test(text)) return text
  if (done.has(text)) return done.get(text)
  const [, before, middle, after] = split(text)
  const plain = middle.replace(/\s+/g, ' ')
  if (content.has(plain)) return keep(text, before + content.get(plain) + after)
  let malay = find(plain)
  if (!settled) askFor(plain)
  const [, number, rest] = plain.match(/^([\d.]+ )(.+)$/) ?? []
  if (malay === null && number && !middle.includes('\n')) return before + number + toMalay(rest) + after // 1.1 Name
  if (malay === null && plain.includes(' · ')) return before + plain.split(' · ').map(toMalay).join(' · ') + after
  if (malay !== null && !exact.has(plain)) { // written the same way as the English: TITLE, Title or title
    if (plain.length > 3 && plain === plain.toUpperCase()) malay = malay.toUpperCase()
    else if (/^\p{Ll}/u.test(plain)) malay = malay.replace(/^\p{Lu}(?=\p{Ll})/u, (letter) => letter.toLowerCase())
    else if (/^\p{Lu}/u.test(plain)) malay = malay.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase())
  }
  return keep(text, malay === null ? text : before + malay + after)
}

function keep(text, result) {
  if (done.size > 5000) done.clear()
  done.set(text, result)
  return result
}

// The text in the language of the website.
export const t = (text) => (language === 'ms' && typeof text === 'string' ? toMalay(text) : text)

export const ask = (question) => window.confirm(t(question))
export const dateLocale = (english) => (language === 'ms' ? 'ms-MY' : english)
