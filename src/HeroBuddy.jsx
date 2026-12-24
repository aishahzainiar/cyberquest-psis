import { useEffect, useState } from 'react'
import Hero3D from './Hero3D'
import { t } from './lang'
import { splitNote } from './lib/noteBlocks'
import { playSound } from './lib/sound'
import { hush, speak, useVoice } from './lib/speech'
import { partsOf } from './notes/formats'
import { lessonFor } from './noteArt'
import { topicCard } from './topicCards'

const WAVE = { name: 'wave' }
const shuffle = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item)

// What the hero reads aloud, in the language of the website.
function wordsOf(slide) {
  if (slide.intro) return [slide.intro.title, lessonFor(slide.intro.title).intro].map(t).join('. ')
  if (slide.quiz) return [slide.quiz.question, ...slide.quiz.options.map(({ text }) => text)].map(t).join('. ')
  return [slide.note.title, ...splitNote(slide.note.content).flatMap(({ title, body, text }) => [title, body, text]).filter(Boolean)].map(t).join('. ')
}

// The parts of a note that can be a question. A title such as EXAMPLE says too little.
const questCards = (note) => partsOf(note).cards.filter(({ title, body }) => body?.length > 15 && !/^(real |more )?examples?\b/i.test(title))

// A question from the note itself: a part of its text, and three titles.
function questOf(note) {
  const cards = questCards(note)
  if (cards.length < 2) return null
  const [right, ...others] = shuffle(cards)
  const text = t(right.body)
  return { right: right.title, text: text.length > 190 ? `${text.slice(0, 185).replace(/\s+\S*$/, '')}...` : text, options: shuffle([right, ...others.slice(0, 2)]).map(({ title }) => title) }
}

function greeting(slide, hero) {
  if (slide.intro) return lessonFor(slide.intro.title).intro
  if (slide.quiz) return 'Pop quiz time! Take your time. I can take away a wrong answer.'
  return `Watch the video first, then open everything. Ready for my ${hero.quest}?`
}

// The hero of the chapter, who goes with the student through the notes.
//   news  { mood, say }: what just happened on the slide, such as a right answer
export default function HeroBuddy({ topicNumber, slide, opened, tried, news }) {
  const hero = topicCard(topicNumber)?.hero
  const voice = useVoice()
  const [own, setOwn] = useState(null)        // what the hero says after a click here, until there is news
  const [readingOf, setReadingOf] = useState(null) // the slide that is read aloud
  const [lastQuest, setQuest] = useState(null)
  // All of them belong to one slide.
  const reading = readingOf === slide.id
  const quest = lastQuest?.slide === slide.id ? lastQuest : null

  useEffect(() => hush, [slide.id])
  if (!hero) return null

  const now = own?.slide === slide.id && own.news === news ? own : news
  const say = (words, mood) => setOwn({ say: words, mood: { name: mood }, slide: slide.id, news })

  function hint() {
    playSound('open')
    if (slide.intro) return say('Press Start when you are ready. I will be right here!', 'wave')
    if (slide.quiz) {
      if (tried.includes(slide.quiz.correct_option)) return say('You have the right answer already. Go on!', 'happy')
      const wrong = slide.quiz.options.filter(({ id }) => id !== slide.quiz.correct_option && !tried.includes(id))
      return wrong.length > 0 ? say(`It is not this one: ${shuffle(wrong)[0].text}`, 'think') : say('Only one answer is left!', 'happy')
    }
    const next = partsOf(slide.note).cards.find(({ index }) => !opened[index])
    return next ? say(`You have not opened this one yet: ${next.title}`, 'think') : say('Everything is open. You can go on!', 'happy')
  }

  function read() {
    if (reading) { hush(); return say('OK, I will be quiet.', 'idle') }
    if (!speak(wordsOf(slide), () => { setReadingOf(null); say('That is all for this page!', 'happy') }, () => setReadingOf(null))) {
      return say('This device has no voice for this language.', 'no')
    }
    setReadingOf(slide.id)
    return say('Listen to me. I am reading this page for you...', 'talk')
  }

  function challenge() {
    const next = questOf(slide.note)
    if (!next) return
    setQuest({ ...next, slide: slide.id, picked: [] })
    say(`${hero.quest}! Which one is it?`, 'think')
  }

  function answer(option) {
    const good = option === quest.right
    playSound(good ? 'win' : 'wrong')
    setQuest({ ...quest, picked: [...quest.picked, option] })
    say(good ? `Correct! ${hero.power}!` : 'Not that one. Read it again!', good ? 'power' : 'no')
  }

  const solved = quest?.picked.includes(quest.right)
  return (
    <section className="buddy" aria-label={`${hero.name}, ${hero.role}`}>
      <button type="button" className="buddy-hero" aria-label={`Say hi to ${hero.name}`} onClick={() => { playSound('shield'); say(hero.lines[2], 'power') }}>
        <Hero3D number={topicNumber} mood={now?.mood ?? WAVE} />
      </button>
      <div>
        <div className="buddy-say" role="status">
          <strong>{hero.name}, {hero.role}</strong>
          <p>{now?.say ?? greeting(slide, hero)}</p>
        </div>
        <div className="buddy-does">
          <button type="button" onClick={hint}>💡 Give me a hint</button>
          {(voice || reading) && <button type="button" aria-pressed={reading} onClick={read}>{reading ? '⏹ Stop reading' : '🔊 Read to me'}</button>}
          {slide.note && questCards(slide.note).length > 1 && <button type="button" className="is-big" onClick={challenge}>⚡ {hero.quest}</button>}
        </div>
      </div>
      {quest && (
        <div className="buddy-quest">
          <h3>⚡ {hero.quest}: which one is this?</h3>
          <blockquote translate="no">{quest.text}</blockquote>
          <div>
            {quest.options.map((option) => (
              <button type="button" key={option} disabled={solved || quest.picked.includes(option)} className={quest.picked.includes(option) ? (option === quest.right ? 'right' : 'wrong') : ''} onClick={() => answer(option)}>{option}</button>
            ))}
          </div>
          <div className="buddy-does">
            {solved && <button type="button" onClick={challenge}>⚡ One more</button>}
            <button type="button" onClick={() => { setQuest(null); say('Good training! Go on with the notes.', 'wave') }}>✕ Close</button>
          </div>
        </div>
      )}
    </section>
  )
}
