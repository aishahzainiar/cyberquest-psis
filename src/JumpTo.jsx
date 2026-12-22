import { useNavigate } from 'react-router-dom'
import { CHAPTERS, subtopicPath } from './syllabus'

// Goes straight to a chapter or an exercise. groups: [[name, [[path, name], ...]], ...]
export default function JumpTo({ groups }) {
  const navigate = useNavigate()
  const chapters = CHAPTERS.map(({ number, title, subtopics }) => [`Chapter ${number} · ${title}`, [
    ...subtopics.map(({ code, name }) => [subtopicPath(code), `${code} ${name}`]),
    [`/student/topics/${number}/mission`, `Chapter ${number} Cyber Mission`],
    [`/student/quiz/${number}`, `Chapter ${number} Quiz Arena`],
  ]])

  return (
    <select
      className="jump-to" aria-label="Jump to a chapter or exercise" value=""
      onChange={(event) => navigate(event.target.value)}
    >
      <option value="" disabled>📖 Jump to...</option>
      {[...chapters, ...groups].map(([name, links]) => (
        <optgroup key={name} label={name}>
          {links.map(([path, text]) => <option key={path} value={path}>{text}</option>)}
        </optgroup>
      ))}
    </select>
  )
}
