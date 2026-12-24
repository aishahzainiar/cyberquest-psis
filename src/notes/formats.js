import { cardPicture } from '../noteArt'
import { splitNote } from '../lib/noteBlocks'

// The ways to show a note. NoteFormat.jsx has the component of each one.
export const FORMATS = {
  comic: ['💥', 'Comic Strip', 'Tap each panel to see what happens'],
  book: ['📖', '3D Flipbook', 'Turn the pages'],
  museum: ['🪐', '3D Museum', 'Drag to turn it, tap a model to read'],
  board: ['🕵️', 'Detective Board', 'Tap the photos to solve the case'],
  wheel: ['🎡', 'Spin the Wheel', 'Spin it and read where it stops'],
  chat: ['💬', 'Live Chat', 'Choose a question and get the answer'],
  story: ['📱', 'Story Mode', 'Tap the arrows, like on your phone'],
  dex: ['👾', 'Creature Scanner', 'Scan every shadow to find out what it is'],
  boxes: ['🎁', 'Mystery Boxes', 'Open every box'],
  tower: ['🏢', '3D Tower', 'Tap a level to pull it out'],
  terminal: ['💻', 'Hacker Terminal', 'Run every command'],
  journey: ['🗺️', 'Quest Map', 'Move to the next stop'],
}

// Title of a note, without its number: [format, 3D video in the note (see src/scenes)].
const NOTES = {
  'key terms: risk, threat, vulnerability and attack': ['comic', 'open-window'],
  'types of cybersecurity studies': ['book', 'four-jobs'],
  'goals of information security': ['museum', 'cia-triad'],
  'attackers and hackers': ['board', 'three-hats'],
  'types of security threats and hazards': ['wheel', 'many-dangers'],
  'sources of security threats': ['chat', 'inside-outside'],

  'security attacks and attack vectors': ['story', 'way-in'],
  'classification of security attacks': ['book', 'four-attacks'],
  'types of security attacks': ['comic', 'ddos-flood'],
  'types of malicious code': ['dex', 'malware-family'],
  'impersonation-based social engineering': ['story', 'tailgating'],
  'computer-based social engineering: phishing': ['board', 'phishing'],
  'mobile-based social engineering': ['chat', 'smishing'],
  'cyber kill methodology flow': ['journey', 'kill-chain'],

  'levels of it infrastructure': ['tower', 'four-levels'],
  'classification of infrastructure security': ['boxes', 'many-layers'],
  'common security infrastructure': ['museum', 'firewall-dmz'],
  'common malware': ['dex', 'wannacry'],
  'malicious software protection programs': ['boxes', 'antivirus'],
  'protection of physical equipment': ['comic', 'server-room'],
  'application security hardening': ['journey', 'patch-race'],
  'cybersecurity and infosec tools': ['terminal', 'tool-team'],

  'security policy governance and management': ['book', 'rule-makers'],
  'information classification': ['tower', 'right-label'],
  'security policy document': ['chat', 'written-rules'],
  'username and password management': ['terminal', 'brute-force'],
  'file and folder permissions': ['boxes', 'two-doors'],
  'protecting data': ['museum', 'two-locks'],
  'security procedures and policies': ['story', 'found-usb'],
  'privilege management': ['tower', 'small-keys'],
  'single sign-on (sso)': ['chat', 'one-login'],
  'auditing': ['board', 'log-detective'],

  'information assurance and information security': ['book', 'bigger-picture'],
  'risk identification': ['journey', 'risk-steps'],
  'the 5 pillars of information assurance': ['museum', 'signed-message'],
  'plan-do-check-act (pdca) model': ['wheel', 'pdca-wheel'],
  'laws and regulations': ['comic', 'data-breach'],
  'security awareness and training': ['story', 'drill-day'],
}
const settingsOf = ({ title }) => NOTES[title.replace(/^[\d.]+\s+/, '').trim().toLowerCase()]

export const videoOf = (note) => settingsOf(note)?.[1]

// A note that a teacher added gets a format from its title, so it always looks the same.
export function formatOf(note) {
  const count = splitNote(note.content).filter((block) => block.title).length
  if (count === 0) return null
  const chosen = settingsOf(note)?.[0]
  if (chosen) return chosen
  const fit = count > 7 ? ['dex', 'boxes', 'story'] : count < 3 ? ['story', 'chat', 'comic'] : Object.keys(FORMATS)
  return fit[[...note.title].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % fit.length]
}

// The parts of a note: texts that are always visible, and the cards of the format between them.
export function partsOf(note) {
  const blocks = splitNote(note.content)
  const first = blocks.findIndex((block) => block.title)
  const cards = blocks.filter((block) => block.title)
    .map(({ title, body }, index) => ({ index, title: title.replace(/^\d+\.\s*/, ''), body, picture: cardPicture(title) }))
  const texts = blocks.map(({ text }, index) => ({ text, before: index < first || first < 0 })).filter(({ text }) => text)
  return { cards, before: texts.filter(({ before }) => before), after: texts.filter(({ before }) => !before) }
}

const COLORS = ['#6d3be0', '#1668b8', '#c2255c', '#0b7285', '#b8460b', '#2b7a3d', '#8a3ab9']
export const colorOf = (index) => ({ '--c': COLORS[index % COLORS.length] })
export const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
