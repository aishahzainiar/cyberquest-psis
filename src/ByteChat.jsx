import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { isActivity, think } from './byte/brain'
import { makeLibrary } from './byte/library'
import { playSound } from './lib/sound'
import { pictureUrl } from './noteArt'
import { CHAPTERS, chapterOf, subtopicOf, subtopicPath } from './syllabus'
import './ByteChat.css'

// Nobody gets help during a test, a quiz, a survey or a live game. There is no menu on the other pages.
const QUIET = /^\/(?:login|register)$|^\/student\/(?:tests|quiz|survey|join)\/.|\/game-maker\/room\/|^\/student\/quiz-games\/.+\/./
const LONGEST = 200

const START = {
  student: ['How do I earn XP?', 'What is phishing?', 'Is there a game about malware?', 'What is in chapter 1?'],
  lecturer: ['How do I make a class?', 'How do I see the results of my class?', 'What is phishing?', 'What is in chapter 1?'],
  admin: ['How do I change the notes, questions, labs or games?', 'How do I open a survey?', 'What is phishing?', 'What is in chapter 1?'],
  visitor: ['What is CYBERQUEST?', 'How do I register?', 'What are the Cyber Games?', 'What is in chapter 1?'],
}

const noteLink = (code) => ({ to: subtopicPath(code), picture: '📖', small: 'Notes', text: `${code} ${subtopicOf(code).name}` })
const activityLink = ({ path, picture, kind, title }) => ({ to: path, picture, small: kind, text: title })
// The Malay of a note is kept for its whole text, and the Malay of the guide for every line.
const partOf = ({ kind, title, body = '', rest = [] }) => ({ title, texts: [...(kind === 'guide' ? body.split('\n') : [body]), ...rest].filter(Boolean) })

// Turns what brain.js found into a message: { say, parts, links, chips }. A chip is an entry or a question.
function reply({ type, found = [], others = [], activities = [], chapter, subtopic, example }, { index, notes, error }, starters) {
  const more = (entries, shown = []) => {
    const names = new Set(shown.map(({ title }) => title.toLowerCase()))
    return entries.filter((entry) => !isActivity(entry) && !names.has(entry.title.toLowerCase()) && names.add(entry.title.toLowerCase())).slice(0, 3)
  }
  if (type === 'hello') return { say: 'Beep beep, hello Cyber Hero! What do you want to know?', chips: starters }
  if (type === 'thanks') return { say: 'You are welcome, Cyber Hero! Ask me again any time.' }
  if (type === 'who') return { say: 'I am BYTE, the robot of CYBERQUEST! I look for answers in the notes and pages of this website. I do not know anything outside it.', chips: starters }
  if (type === 'cheat') return { say: 'Beep! I cannot give answers of quizzes, tests or labs. But I can help you understand the topic. Which topic is it?' }
  if (type === 'empty' || type === 'unclear') return { say: 'Which topic do you mean? Write one or two important words, such as "phishing" or "XP".', chips: starters }
  if (type === 'no-example') return { say: 'I have no example for this one. The notes explain more.', links: found.filter((entry) => entry.subtopic).map((entry) => noteLink(entry.subtopic)) }

  if (type === 'chapter' || type === 'subtopic') {
    const item = CHAPTERS.find(({ number }) => number === (chapter ?? chapterOf(subtopic)))
    const part = subtopic && item?.subtopics.find(({ code }) => code === subtopic)
    if (part) return { say: 'This is in the notes:', parts: [{ title: `${part.code} ${part.name}`, texts: [part.aim, ...part.points.map(([, name]) => `• ${name}`)] }], links: [noteLink(part.code)] }
    if (item && !subtopic) return { say: `Chapter ${item.number} has these lessons:`, parts: [{ title: item.title, texts: [] }], links: item.subtopics.map(({ code }) => noteLink(code)) }
    return { say: 'I cannot find this chapter. There are five chapters.', chips: starters }
  }

  if (type === 'activities') return { say: found[0] && !isActivity(found[0]) ? 'Practise it here:' : 'I found this for you:', links: activities.map(activityLink), chips: more(found) }

  if (type === 'unknown') {
    const say = error ? 'I cannot read the notes now. Please try again later.' : 'I do not know this. I can only answer questions about CYBERQUEST and its lessons.'
    if (others.length > 0) return { say, ask: 'Do you mean one of these?', chips: others.filter((entry) => !isActivity(entry)), links: others.filter(isActivity).map(activityLink) }
    return { say, ask: 'You can ask me, for example:', chips: starters }
  }

  if (type === 'compare') return { say: 'Look at them side by side:', parts: found.map(partOf), links: [...new Set(found.map((entry) => entry.subtopic))].map(noteLink) }

  const [entry] = found
  if (entry.kind === 'guide') return { parts: [partOf(entry)], links: entry.path ? [{ to: entry.path, text: entry.action }] : [], chips: more(others, found) }
  if (entry.kind === 'subtopic') return { say: notes ? 'This is in the notes:' : 'You will learn this here. Log in to read the notes:', parts: [partOf(entry)], links: [noteLink(entry.subtopic)], chips: more(others, found) }

  const cards = (entry.cards ?? []).map((id) => index.entries.find((other) => other.id === id))
  const practice = index.entries.filter((other) => isActivity(other) && other.subtopic === entry.subtopic)
  const word = entry.title.toLowerCase()
  const fit = practice.find(({ title, body }) => `${title} ${body}`.toLowerCase().includes(word)) ?? practice.find(({ kind }) => kind === '3D Simulation')
  return {
    say: example ? 'Here is an example from the notes:' : 'I found this in the notes:',
    parts: [partOf(entry)],
    links: [noteLink(entry.subtopic), ...(fit ? [activityLink(fit)] : [])],
    ask: cards.length > 0 ? 'Tap one to read more:' : '',
    chips: cards.length > 0 ? cards : more(others, found),
  }
}

function Message({ message, onAsk, onGo }) {
  if (message.mine) return <p className="byte-mine" translate="no">{message.mine}</p>
  if (message.picked) return <p className="byte-mine">{message.picked}</p>
  const { say, parts = [], links = [], ask, chips = [] } = message
  return (
    <div className="byte-says">
      {say && <p>{say}</p>}
      {parts.map(({ title, texts }) => (
        <div className="byte-part" key={title + texts[0]}>
          <strong>{title}</strong>
          {texts.map((text) => <p key={text}>{text}</p>)}
        </div>
      ))}
      {links.length > 0 && (
        <div className="byte-links">
          {links.map(({ to, picture, small, text }) => (
            <Link key={to + text} to={to} onClick={onGo}>
              {picture && <img src={pictureUrl(picture)} alt="" />}
              <span>{small && <small>{small}</small>}<b>{text}</b></span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      )}
      {ask && chips.length > 0 && <p>{ask}</p>}
      {chips.length > 0 && (
        <div className="byte-chips">
          {chips.map((chip) => <button type="button" key={chip.id ?? chip} onClick={() => onAsk(chip)}>{chip.title ?? chip}</button>)}
        </div>
      )}
    </div>
  )
}

function Chat({ profile, open, onClose }) {
  const [library, setLibrary] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [waiting, setWaiting] = useState(null) // a question that waits for the library
  const log = useRef(null)
  const field = useRef(null)
  const last = useRef(null)
  const starters = START[profile?.role ?? 'visitor'] ?? START.student

  useEffect(() => {
    let mounted = true
    makeLibrary(profile).then((result) => { if (mounted) setLibrary(result) })
    return () => { mounted = false }
  }, [profile])

  useEffect(() => { if (open) field.current?.focus({ preventScroll: true }) }, [open])

  // BYTE thinks for a moment, and answers when the notes are here.
  useEffect(() => {
    if (!waiting || !library) return undefined
    const timer = setTimeout(() => {
      const result = waiting.id ? { type: 'answer', found: [waiting], others: [] } : think(library.index, waiting, last.current)
      if (result.found?.length) last.current = result.found[0]
      setMessages((now) => [...now, reply(result, library, starters)])
      setWaiting(null)
      playSound('open')
    }, 450)
    return () => clearTimeout(timer)
  }, [waiting, library, starters])

  // The question stays in view above its answer.
  useEffect(() => {
    const mine = log.current?.querySelectorAll('.byte-mine')
    const newest = mine?.[mine.length - 1]
    if (newest) log.current.scrollTop = newest.offsetTop - 12
  }, [messages, waiting])

  function send(question) {
    if (waiting) return
    setMessages((now) => [...now, typeof question === 'string' && !starters.includes(question) ? { mine: question } : { picked: question.title ?? question }])
    setWaiting(question)
  }

  function handleSubmit(e) {
    e.preventDefault()
    const question = text.trim()
    if (!question || waiting) return
    setText('')
    send(question)
  }

  // On a phone the chat covers the page, so it closes when somebody goes to another page.
  const go = () => { if (window.matchMedia('(max-width: 700px)').matches) onClose() }

  return (
    <section className="byte-chat" id="byte-chat" hidden={!open} role="dialog" aria-label="Chat with BYTE" onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <header>
        <img src={pictureUrl('🤖')} alt="" />
        <div><strong>BYTE</strong><small>Your CYBERQUEST helper</small></div>
        {messages.length > 0 && <button type="button" onClick={() => { setMessages([]); setWaiting(null); last.current = null }}>Clear</button>}
        <button type="button" className="byte-close" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      <div className="byte-log" ref={log} role="log" tabIndex={-1}>
        <Message message={{ say: 'Beep! I am BYTE. Ask me about the lessons or about this website.', chips: starters }} onAsk={send} onGo={go} />
        {messages.map((message, i) => <Message key={i} message={message} onAsk={send} onGo={go} />)}
        {waiting && <p className="byte-says byte-thinks"><span className="byte-hidden">BYTE is thinking...</span><i></i><i></i><i></i></p>}
      </div>
      <form onSubmit={handleSubmit}>
        <input ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={LONGEST} placeholder="Type your question..." aria-label="Your question for BYTE" autoComplete="off" />
        <button type="submit" disabled={!text.trim() || Boolean(waiting)} aria-label="Send">➤</button>
      </form>
    </section>
  )
}

// BYTE, the helper in the corner of every page.
export default function ByteChat() {
  const { user, profile, loading } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [used, setUsed] = useState(false)
  const button = useRef(null)
  // Just after switching accounts, the previous user's profile is still here.
  const mine = user && profile?.id === user.id ? profile : null
  if (loading || (user && !mine) || QUIET.test(pathname)) return null

  function close() {
    setOpen(false)
    setTimeout(() => button.current?.focus({ preventScroll: true })) // on a phone the button is hidden until then
  }

  return (
    <div className="byte-corner">
      {used && <Chat key={mine?.id ?? 'visitor'} profile={mine} open={open} onClose={close} />}
      <button
        type="button" className="byte-button" ref={button} aria-expanded={open} aria-controls="byte-chat" aria-label="Ask BYTE"
        onClick={() => { playSound('open'); setUsed(true); setOpen(!open) }}
      >
        <img src={pictureUrl('🤖')} alt="" />
        <span>Ask BYTE</span>
      </button>
    </div>
  )
}
