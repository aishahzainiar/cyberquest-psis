import { useSyncExternalStore } from 'react'
import { getLanguage } from '../lang'

// Reads texts aloud with a voice of the device. A device without a Malay voice may use an Indonesian one.
const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
const LANGUAGES = { en: ['en'], ms: ['ms', 'id'] }
let onCut = null // tells the reader that somebody else speaks now
let reading = 0 // changes with every new text, so that an old one cannot report its end

function voiceNow() {
  const voices = synth?.getVoices() ?? []
  for (const language of LANGUAGES[getLanguage()]) {
    const fit = voices.filter(({ lang }) => lang.toLowerCase().startsWith(language))
    if (fit.length) return fit.find(({ localService }) => localService) ?? fit[0]
  }
  return null
}

// The voices arrive a little later than the page.
export const useVoice = () => useSyncExternalStore((listener) => {
  synth?.addEventListener?.('voiceschanged', listener)
  return () => synth?.removeEventListener?.('voiceschanged', listener)
}, () => voiceNow()?.voiceURI ?? null)

export function hush() {
  reading += 1
  synth?.cancel()
  const cut = onCut
  onCut = null
  cut?.()
}

// Texts must be in the language of the website already. Long texts are read in short pieces, because some browsers stop.
export function speak(text, onEnd = () => {}, onStop = null) {
  hush()
  const voice = voiceNow()
  const parts = text.replace(/[\p{Extended_Pictographic}\uFE0F•→]/gu, ' ').match(/[^.!?:;\n]+[.!?:;\n]*/g)?.map((part) => part.trim()).filter((part) => /[\p{L}\p{N}]/u.test(part)) ?? []
  if (!voice || !parts.length) return false
  const mine = reading
  onCut = onStop
  parts.forEach((part, i) => {
    const words = new SpeechSynthesisUtterance(part)
    Object.assign(words, { voice, lang: voice.lang, rate: 0.98 })
    if (i === parts.length - 1) words.onend = () => { if (mine === reading) { onCut = null; onEnd() } }
    words.onerror = () => { if (mine === reading) { reading += 1; onCut = null; onEnd() } }
    synth.speak(words)
  })
  return true
}
