import { bySubtopic, chapterOf, CHAPTERS } from './syllabus'
import './Syllabus.css'

// Items with a subtopic, under the chapter that they belong to and in the order of the syllabus.
export default function ChapterGroups({ items, className = '', children }) {
  const numbers = [...new Set(items.map((item) => chapterOf(item.subtopic)))].sort((a, b) => a - b)
  return numbers.map((number) => (
    <section className="chapter-group centered" key={number}>
      <h2><small>CHAPTER {number}</small> {CHAPTERS.find((chapter) => chapter.number === number)?.title}</h2>
      <div className={`topic-grid centered ${className}`}>
        {items.filter((item) => chapterOf(item.subtopic) === number).sort(bySubtopic).map(children)}
      </div>
    </section>
  ))
}
