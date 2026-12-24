import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from './lang'
import { certificatePdf, drawCertificate } from './lib/certificate'
import { useGifts } from './lib/gifts'
import { playSound } from './lib/sound'
import './ManageClasses.css'
import './Gifts.css'

export default function Certificate() {
  const language = useLanguage()
  const { gifts, error } = useGifts()
  const [picture, setPicture] = useState(null) // { canvas, url }
  const [failed, setFailed] = useState(false)
  const ready = gifts && (gifts.staff || gifts.certificate)
  // The same answer again must not draw the certificate again.
  const facts = ready ? JSON.stringify({ name: gifts.name, chapters: gifts.chapters, certificate: gifts.certificate }) : ''
  const done = gifts?.chapters.filter((chapter) => chapter.done).length

  useEffect(() => {
    if (!facts) return undefined
    let mounted = true
    drawCertificate(JSON.parse(facts))
      .then((canvas) => { if (mounted) setPicture({ canvas, url: canvas.toDataURL('image/jpeg', 0.85) }) })
      .catch(() => { if (mounted) setFailed(true) })
    return () => { mounted = false }
  }, [facts, language])

  async function download() {
    const url = URL.createObjectURL(await certificatePdf(picture.canvas))
    const link = document.createElement('a')
    link.href = url
    link.download = `CYBERQUEST-${gifts.certificate?.number ?? 'SAMPLE'}.pdf`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    playSound('badge')
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">MY PROGRESS</span>
          <h1>Cyber Hero Certificate 📜</h1>
          <p>{gifts?.certificate ? 'You did it! You completed every chapter. Download your certificate and show it to the world.' : 'Complete every chapter to get your own certificate.'}</p>
        </div>
      </header>
      {(error || failed) && <div className="class-message error" role="alert">{error || 'The certificate could not be drawn. Please open this page again.'}</div>}
      {!gifts && !error && <p>Loading your certificate...</p>}
      {gifts?.staff && <div className="class-message success">This is a sample with your name. A student gets a real one after completing every chapter.</div>}

      {ready && (
        <section className="certificate">
          {picture ? <img src={picture.url} alt="Cyber Hero Certificate" /> : !failed && <p>Drawing your certificate...</p>}
          {picture && (
            <div className="class-actions">
              <button type="button" className="class-btn primary" onClick={download}>⬇ Download PDF</button>
              {!gifts.staff && <span>Is your name wrong? Ask the administrator to correct it, then download again.</span>}
            </div>
          )}
        </section>
      )}

      {gifts && !ready && (
        <section className="certificate-way">
          <div className="progress-row"><span>Chapters completed</span><strong>{done} of {gifts.chapters.length}</strong></div>
          <div className="progress-track"><span style={{ width: `${(100 * done) / Math.max(1, gifts.chapters.length)}%` }}></span></div>
          <ol>
            {gifts.chapters.map((chapter) => (
              <li key={chapter.number} className={chapter.done ? 'done' : ''}>
                <span aria-hidden="true">{chapter.done ? '✅' : '🔒'}</span>
                <div><small>Chapter {chapter.number}</small><strong>{chapter.title}</strong></div>
                {!chapter.done && <Link className="class-btn" to={`/student/topics/${chapter.number}`}>Go →</Link>}
              </li>
            ))}
          </ol>
          <p>Read every subtopic, solve the case study, take the quiz and answer the surveys of a chapter. All chapters must be in the same class.</p>
        </section>
      )}
    </>
  )
}
