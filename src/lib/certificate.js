import { dateLocale, t } from '../lang'
import { pictureUrl } from '../noteArt'

// An A4 page on its side, 200 dots per inch.
const WIDTH = 2338
const HEIGHT = 1654
const DISPLAY = "'Russo One', 'Nunito', sans-serif"
const TEXT = "'Nunito', sans-serif"

const loadImage = (src) => new Promise((done) => {
  const image = new Image()
  image.onload = () => done(image)
  image.onerror = () => done(null)
  image.src = src
})

// Draws the certificate. info: { name, chapters, certificate }. Without a certificate it is a sample.
export async function drawCertificate({ name, chapters, certificate }) {
  // Only the letters of a text load their part of a font, so the texts are given here.
  await Promise.all([`400 90px ${DISPLAY}`, `700 40px ${TEXT}`, `900 40px ${TEXT}`].map((font) => document.fonts.load(font, `CYBERQUEST ${name}`).catch(() => {})))
  const [byte, trophy] = await Promise.all(['🤖', '🏆'].map((emoji) => loadImage(pictureUrl(emoji))))
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const pen = canvas.getContext('2d')
  const middle = WIDTH / 2

  // One line in the middle, smaller when it is too long.
  const line = (text, y, size, color, font = TEXT, weight = 700, room = WIDTH - 460) => {
    let now = size
    do {
      pen.font = `${weight} ${now}px ${font}`
      now -= 2
    } while (pen.measureText(text).width > room && now > 20)
    pen.fillStyle = color
    pen.fillText(text, middle, y)
  }

  const paper = pen.createLinearGradient(0, 0, WIDTH, HEIGHT)
  paper.addColorStop(0, '#fbf8ff')
  paper.addColorStop(1, '#efe6ff')
  pen.fillStyle = '#2a1458'
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  pen.fillStyle = paper
  pen.fillRect(56, 56, WIDTH - 112, HEIGHT - 112)
  pen.strokeStyle = '#d99a1c'
  pen.lineWidth = 8
  pen.strokeRect(82, 82, WIDTH - 164, HEIGHT - 164)
  pen.strokeStyle = '#7c3aed'
  pen.lineWidth = 3
  pen.strokeRect(102, 102, WIDTH - 204, HEIGHT - 204)
  pen.fillStyle = '#7c3aed'
  for (const [x, y] of [[82, 82], [WIDTH - 82, 82], [82, HEIGHT - 82], [WIDTH - 82, HEIGHT - 82]]) {
    pen.beginPath()
    pen.moveTo(x, y - 46)
    pen.lineTo(x + 46, y)
    pen.lineTo(x, y + 46)
    pen.lineTo(x - 46, y)
    pen.fill()
  }

  pen.textAlign = 'center'
  if (byte) pen.drawImage(byte, 190, 170, 230, 230)
  if (trophy) pen.drawImage(trophy, WIDTH - 420, 170, 230, 230)
  line('CYBERQUEST', 250, 88, '#5b21b6', DISPLAY, 400, 1300)
  line(t('LEARN. PLAY. DEFEND.'), 312, 34, '#7a6a99', TEXT, 900, 1300)
  line(t('Cyber Hero Certificate'), 480, 112, '#2a1458', DISPLAY, 400)
  line(t('This certificate is proudly given to'), 590, 42, '#5a4b78')
  line(name, 730, 104, '#b45309', DISPLAY, 400)
  pen.fillStyle = '#d99a1c'
  pen.fillRect(middle - 560, 768, 1120, 5)
  line(t(`for completing all ${chapters.length} chapters of CYBERQUEST: the lessons, case studies and quizzes.`), 850, 42, '#5a4b78')

  chapters.forEach(({ number, title }, index) => {
    line(`${t(`Chapter ${number}`)} · ${t(title)}`, 965 + index * 72, 44, '#2a1458', TEXT, 900)
  })

  const bottom = HEIGHT - 190
  const issued = new Date(certificate?.issued_at ?? Date.now()).toLocaleDateString(dateLocale('en-GB'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' })
  const facts = [
    ['Class', certificate?.class_name ?? '—'],
    ['Date', issued],
    ['Certificate number', certificate?.number ?? 'CQ-0000-SAMPLE'],
  ]
  facts.forEach(([label, value], index) => {
    const x = middle + (index - 1) * 640
    pen.fillStyle = '#7a6a99'
    pen.font = `700 32px ${TEXT}`
    pen.fillText(t(label), x, bottom)
    pen.fillStyle = '#2a1458'
    let size = 42
    do {
      pen.font = `900 ${size}px ${TEXT}`
      size -= 2
    } while (pen.measureText(value).width > 600 && size > 18)
    pen.fillText(value, x, bottom + 54)
  })

  if (!certificate) {
    pen.save()
    pen.translate(middle, HEIGHT / 2)
    pen.rotate(-0.42)
    pen.fillStyle = '#7c3aed2e'
    pen.font = `400 420px ${DISPLAY}`
    pen.textBaseline = 'middle'
    pen.fillText(t('SAMPLE'), 0, 0, WIDTH - 300)
    pen.restore()
  }
  return canvas
}

// A PDF with one A4 page that shows the picture. A PDF can hold a JPEG as it is.
export async function certificatePdf(canvas) {
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.93) })
  const jpeg = new Uint8Array(await blob.arrayBuffer())
  const page = 'q 841.89 0 0 595.28 0 0 cm /P Do Q'
  const parts = []
  const starts = []
  let length = 0
  const add = (part) => {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : part
    parts.push(bytes)
    length += bytes.length
  }
  const object = (...content) => {
    starts.push(length)
    add(`${starts.length} 0 obj\n`)
    content.forEach(add)
    add('\nendobj\n')
  }
  add('%PDF-1.4\n')
  add(new Uint8Array([37, 226, 227, 207, 211, 10])) // tells programs that this file is not a text
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /P 4 0 R >> >> /Contents 5 0 R >>')
  object(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream')
  object(`<< /Length ${page.length} >>\nstream\n${page}\nendstream`)
  const table = length
  add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('')}`)
  add(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}
