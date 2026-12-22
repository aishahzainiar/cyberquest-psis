import { useSyncExternalStore } from 'react'
import words from './malay.txt?raw'

// English and Malay. The code is written in English, and malay.txt has the Malay of every text.
// The JSX runtime beside this file translates texts when they are shown, so a page needs no extra code.
// A text that is not in malay.txt, such as a name, stays as it is.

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

// Emoji, arrows and spaces around a text are kept, so malay.txt does not need them.
const split = (text) => text.match(/^([^\p{L}\p{N}("'{[<.]*)(.*?)([^\p{L}\p{N})"'}\].!?%>]*)$/su)
const core = (text) => split(text)[2]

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
patterns.sort((a, b) => b.size - a.size) // the most precise one first

function find(text) {
  const same = exact.get(text) ?? lowercase.get(text.toLowerCase())
  if (same !== undefined) return same
  for (const { test, malay } of patterns) {
    const parts = text.match(test)
    if (parts) {
      let next = 1
      // {1} and {2} are used when Malay needs another order.
      return malay.replace(/\{(\d?)#?\}/g, (_, place) => toMalay(parts[place ? Number(place) : next++]))
    }
  }
  return null
}

const done = new Map()

function toMalay(text) {
  if (!/\p{L}{2}/u.test(text)) return text
  if (done.has(text)) return done.get(text)
  const [, before, middle, after] = split(text)
  const plain = middle.replace(/\s+/g, ' ')
  let malay = find(plain)
  const [, number, rest] = plain.match(/^([\d.]+ )(.+)$/) ?? []
  if (malay === null && number) return before + number + toMalay(rest) + after // 1.1 Name
  if (malay === null && plain.includes(' · ')) return before + plain.split(' · ').map(toMalay).join(' · ') + after
  if (malay !== null && !exact.has(plain)) { // written the same way as the English: TITLE, Title or title
    if (plain.length > 3 && plain === plain.toUpperCase()) malay = malay.toUpperCase()
    else if (/^\p{Ll}/u.test(plain)) malay = malay.replace(/^\p{Lu}(?=\p{Ll})/u, (letter) => letter.toLowerCase())
    else if (/^\p{Lu}/u.test(plain)) malay = malay.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase())
  }
  const result = malay === null ? text : before + malay + after
  if (done.size > 5000) done.clear()
  done.set(text, result)
  return result
}

// The text in the language of the website.
export const t = (text) => (language === 'ms' && typeof text === 'string' ? toMalay(text) : text)

export const ask = (question) => window.confirm(t(question))
export const dateLocale = (english) => (language === 'ms' ? 'ms-MY' : english)
