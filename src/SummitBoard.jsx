import { pictureUrl } from './noteArt'
import { PEOPLE } from './summitMessages'
import { COLS, ROWS } from './lib/beam'

const W = 100
const H = 80
const BEAM_HEIGHT = 12 // how far the light floats above the ground

const x = (c) => (c + 0.5) * W
const y = (r) => (r + 0.5) * H

const BLOCK_TOPS = ['#4a3a92', '#54429f']

// The floating island with its mirrors, trees and people.
export default function SummitBoard({ level, mirrors, beam, sending, disabled, onTurn }) {
  const path = beam.points.map(([c, r], i) => `${i ? 'L' : 'M'}${x(c)} ${y(r) - BEAM_HEIGHT}`).join(' ')

  // Things that are further away are drawn first.
  const things = [
    { ...level.source, kind: 'source' },
    ...level.trees.map((tree) => ({ ...tree, kind: 'tree' })),
    ...level.targets.map((target) => ({ ...target, kind: 'person' })),
    ...mirrors.map((mirror, index) => ({ ...mirror, index, kind: 'mirror' })),
  ].sort((a, b) => a.r - b.r || a.c - b.c)

  return (
    <svg className="summit-board" viewBox={`-16 -52 ${COLS * W + 32} ${ROWS * H + 150}`} role="group" aria-label="Mirror puzzle">
      <defs>
        <linearGradient id="summit-cliff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2b78" />
          <stop offset="1" stopColor="#150f33" />
        </linearGradient>
        <linearGradient id="summit-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9fbff" stopOpacity=".95" />
          <stop offset="1" stopColor="#5cc8ff" stopOpacity=".6" />
        </linearGradient>
      </defs>

      <g aria-hidden="true">
        <path d={`M0 ${ROWS * H} H${COLS * W} L${COLS * W - 60} ${ROWS * H + 52} L430 ${ROWS * H + 40} L330 ${ROWS * H + 92} L210 ${ROWS * H + 48} L70 ${ROWS * H + 60} Z`} fill="url(#summit-cliff)" />
        <path d={`M210 ${ROWS * H + 48} L330 ${ROWS * H + 92} L300 ${ROWS * H} H150 Z`} fill="#ffffff" opacity=".06" />
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const c = i % COLS
          const r = Math.floor(i / COLS)
          return (
            <g key={i}>
              <rect x={c * W + 1.5} y={r * H + 1.5} width={W - 3} height={H - 3} rx="12" fill="#2a1f5c" />
              <rect x={c * W + 1.5} y={r * H + 1.5} width={W - 3} height={H - 10} rx="12" fill={BLOCK_TOPS[(c + r) % 2]} />
            </g>
          )
        })}
      </g>

      <g className={`summit-beam ${beam.hit ? 'hit' : ''}`} aria-hidden="true">
        <path d={path} className="beam-glow" />
        <path d={path} className="beam-core" />
      </g>

      {things.map((thing) => {
        const place = `translate(${x(thing.c)} ${y(thing.r)})`
        if (thing.kind === 'mirror') {
          const turn = () => !disabled && onTurn(thing.index)
          return (
            <g
              key={`m${thing.index}`}
              className="summit-mirror"
              transform={place}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-disabled={disabled}
              aria-label={`Mirror in row ${thing.r + 1}, column ${thing.c + 1}, leaning ${thing.slash ? 'right' : 'left'}. Turn it.`}
              onClick={turn}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                turn()
              }}
            >
              <rect className="mirror-tile" x={-W / 2 + 4} y={-H / 2 + 4} width={W - 8} height={H - 15} rx="10" />
              <g className="mirror-panel" style={{ transform: `scaleX(${thing.slash ? 1 : -1})` }}>
                <path d="M-34 20 L34 -10 L34 -3 L-34 27 Z" fill="#8c6bff" />
                <path d="M-34 20 L34 -10 L34 -38 L-34 -8 Z" fill="url(#summit-glass)" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
                <path d="M-24 8 L-10 2 L-10 -12 L-24 -6 Z" fill="#ffffff" opacity=".55" />
              </g>
            </g>
          )
        }
        if (thing.kind === 'person') {
          const { name, picture } = PEOPLE[thing.id]
          return (
            <g key={thing.id} transform={place} className={`summit-person ${thing.id === 'hacker' ? 'hacker' : ''} ${beam.hit === thing.id ? 'lit' : ''}`}>
              <ellipse cx="0" cy="14" rx="38" ry="15" />
              <image href={pictureUrl(picture)} x="-34" y="-54" width="68" height="68" />
              <rect x="-47" y="12" width="94" height="25" rx="12.5" />
              <text y="30" textAnchor="middle">{name}</text>
            </g>
          )
        }
        const isSource = thing.kind === 'source'
        return (
          <g key={`${thing.kind}${thing.c}-${thing.r}`} transform={place} aria-hidden="true">
            <ellipse cx="0" cy="18" rx="32" ry="12" fill="#00000050" />
            <image href={pictureUrl(isSource ? '🤖' : '🌲')} x="-37" y="-52" width="74" height="74" />
          </g>
        )
      })}

      {sending && (
        <g className="summit-parcel" style={{ offsetPath: `path('${path}')` }} aria-hidden="true">
          <circle r="21" />
          <image href={pictureUrl('📧')} x="-15" y="-15" width="30" height="30" />
        </g>
      )}
    </svg>
  )
}
