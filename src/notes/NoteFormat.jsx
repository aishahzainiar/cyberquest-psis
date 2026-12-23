import Board from './Board'
import Book from './Book'
import Boxes from './Boxes'
import Chat from './Chat'
import Comic from './Comic'
import Dex from './Dex'
import Journey from './Journey'
import Museum from './Museum'
import Story from './Story'
import Terminal from './Terminal'
import Tower from './Tower'
import Wheel from './Wheel'
import './NoteFormats.css'

const COMPONENTS = { comic: Comic, book: Book, museum: Museum, board: Board, wheel: Wheel, chat: Chat, story: Story, dex: Dex, boxes: Boxes, tower: Tower, terminal: Terminal, journey: Journey }

// Shows the cards of a note in one of the formats of formats.js. onSee(index) is called for each card that is opened.
export default function NoteFormat({ format, ...props }) {
  const Format = COMPONENTS[format]
  return <div className={`nf nf-is-${format}`}><Format {...props} /></div>
}
