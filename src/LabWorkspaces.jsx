import { useEffect, useRef, useState } from 'react'
import { createShell } from './lib/shell'
import { sha256 } from './lib/sha256'
import { caesar, firewallState, fromBase64, toBase64 } from './lib/labTools'

// The practice area of a lab. world comes from the database. onState tells the page
// what the student has done, for tasks that are checked by looking at the work.

export function Terminal({ world, onState, create = createShell, tip = 'CyberQuest practice terminal. Type help to see all commands.' }) {
  const [shell] = useState(() => create(world))
  const [entries, setEntries] = useState([])
  const [line, setLine] = useState('')
  const [history, setHistory] = useState([])
  const [position, setPosition] = useState(0)
  const screen = useRef(null)
  const input = useRef(null)

  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight
  }, [entries])

  function run(event) {
    event.preventDefault()
    const text = line.trim()
    const prompt = shell.prompt()
    setLine('')
    if (text === 'clear') {
      setEntries([])
    } else {
      const result = text ? shell.run(text) : { output: '' }
      setEntries([...entries, { prompt, text, ...result }].slice(-200))
      onState(shell.state())
    }
    if (text) {
      setHistory([...history, text])
      setPosition(history.length + 1)
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Tab' && line && !event.shiftKey) {
      const full = shell.complete(line)
      // Nothing to finish: let Tab move to the next control, so nobody gets stuck here.
      if (full !== line) {
        event.preventDefault()
        setLine(full)
      }
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      const next = Math.min(history.length, Math.max(0, position + (event.key === 'ArrowUp' ? -1 : 1)))
      setPosition(next)
      setLine(history[next] ?? '')
    }
  }

  function focusInput() {
    if (!window.getSelection()?.toString()) input.current?.focus()
  }

  return (
    <div className="terminal" ref={screen} onClick={focusInput}>
      <p className="terminal-tip">{tip}</p>
      <div role="log" aria-label="Terminal output">
        {entries.map((entry, i) => (
          <div key={i}>
            <p><b>{entry.prompt}</b> {entry.text}</p>
            {entry.output && <pre className={entry.error ? 'bad' : ''}>{entry.output}</pre>}
          </div>
        ))}
      </div>
      <form onSubmit={run}>
        <label htmlFor="terminal-line">{shell.prompt()}</label>
        <input
          id="terminal-line"
          ref={input}
          aria-label="Command"
          value={line}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck="false"
          enterKeyHint="go"
          onChange={(event) => setLine(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </form>
    </div>
  )
}

const TOOLS = [
  ['caesar', 'Caesar'],
  ['decode', 'Base64 decode'],
  ['encode', 'Base64 encode'],
  ['sha256', 'SHA-256'],
]

export function CipherBench({ world }) {
  const [text, setText] = useState('')
  const [tool, setTool] = useState('caesar')
  const [shift, setShift] = useState(0)
  const results = {
    caesar: () => caesar(text, -shift),
    decode: () => fromBase64(text),
    encode: () => toBase64(text),
    sha256: () => sha256(text),
  }
  const result = text ? results[tool]() : ''

  return (
    <div className="bench">
      <h3>Messages</h3>
      <div className="bench-notes">
        {world.messages.map(([name, content]) => (
          <button type="button" key={name} onClick={() => setText(content)}><strong>{name}</strong><code translate="no">{content}</code></button>
        ))}
      </div>

      <label className="bench-field">Input
        <textarea rows="3" value={text} spellCheck="false" placeholder="Choose a message above, or type here" onChange={(event) => setText(event.target.value)} />
      </label>

      <div className="bench-tools" role="group" aria-label="Tool">
        {TOOLS.map(([id, name]) => (
          <button type="button" key={id} aria-pressed={tool === id} onClick={() => setTool(id)}>{name}</button>
        ))}
      </div>

      {tool === 'caesar' && (
        <label className="bench-shift">Move letters back by <strong>{shift}</strong>
          <input type="range" min="0" max="25" value={shift} onChange={(event) => setShift(Number(event.target.value))} />
        </label>
      )}

      <h3>Result</h3>
      <output className="bench-result" translate={result ? 'no' : undefined}>{result ?? 'This is not Base64 text.'}</output>
      <button type="button" className="secondary-btn" disabled={!result} onClick={() => setText(result)}>Use This Result ↑</button>
    </div>
  )
}

export function Firewall({ world, onState }) {
  const [rules, setRules] = useState([])
  const [fallback, setFallback] = useState(world.fallback)
  const [draft, setDraft] = useState({ action: 'allow', source: 'any', port: 'any' })
  const [nextId, setNextId] = useState(1)
  const nameOf = (list, id) => list.find(([value]) => value === id)?.[1]
  const results = firewallState(world.flows, rules, fallback)

  function update(newRules, newFallback = fallback) {
    setRules(newRules)
    setFallback(newFallback)
    onState(firewallState(world.flows, newRules, newFallback))
  }

  function moveUp(index) {
    const next = [...rules]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    update(next)
  }

  function addRule(event) {
    event.preventDefault()
    update([...rules, { ...draft, id: nextId }])
    setNextId(nextId + 1)
  }

  const picker = (name, label, options) => (
    <label>{label}
      <select value={draft[name]} onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )

  return (
    <div className="bench">
      <h3>Firewall rules</h3>
      <ol className="fw-rules">
        {rules.map((rule, i) => (
          <li key={rule.id}>
            <b className={rule.action}>{rule.action === 'allow' ? 'Allow' : 'Deny'}</b>
            <span>{nameOf(world.sources, rule.source)} → {nameOf(world.ports, rule.port)}</span>
            <button type="button" disabled={i === 0} aria-label={`Move rule ${i + 1} up`} onClick={() => moveUp(i)}>↑</button>
            <button type="button" aria-label={`Delete rule ${i + 1}`} onClick={() => update(rules.filter((item) => item !== rule))}>✕</button>
          </li>
        ))}
        <li className="fw-default">
          <label htmlFor="fw-default">Everything else</label>
          <select id="fw-default" value={fallback} onChange={(event) => update(rules, event.target.value)}>
            <option value="allow">Allow</option>
            <option value="deny">Deny</option>
          </select>
        </li>
      </ol>

      <form className="fw-new" onSubmit={addRule}>
        {picker('action', 'Action', [['allow', 'Allow'], ['deny', 'Deny']])}
        {picker('source', 'From', world.sources)}
        {picker('port', 'Port', world.ports)}
        <button className="secondary-btn">Add Rule</button>
      </form>

      <h3>Test traffic</h3>
      <ul className="fw-flows" aria-live="polite">
        {world.flows.map((flow) => {
          const passed = results[`flow:${flow.id}`] === 'allow'
          return (
            <li key={flow.id}>
              <span>{flow.name}<small>{nameOf(world.sources, flow.source)}, port {flow.port}</small></span>
              <b className={passed ? 'allow' : 'deny'}>{passed ? '→ Gets in' : '✕ Blocked'}</b>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function LogViewer({ world }) {
  const [search, setSearch] = useState('')
  const [result, setResult] = useState('all')
  const word = search.trim().toLowerCase()
  const shown = world.events.filter((event) =>
    (result === 'all' || event.result === result) && Object.values(event).join(' ').toLowerCase().includes(word))

  return (
    <div className="bench">
      <div className="log-filters">
        <label>Search
          <input type="search" value={search} placeholder="IP address, user or action" onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label>Result
          <select value={result} onChange={(event) => setResult(event.target.value)}>
            <option value="all">All</option>
            <option value="success">success</option>
            <option value="failed">failed</option>
          </select>
        </label>
      </div>
      <p className="log-count" role="status"><strong>{shown.length}</strong> of {world.events.length} events</p>
      <div className="log-table" tabIndex="0" role="region" aria-label="Server log">
        <table>
          <thead><tr><th>Time</th><th>IP address</th><th>User</th><th>Action</th><th>Result</th></tr></thead>
          <tbody>
            {shown.map((event, i) => (
              <tr key={i} className={event.result}>
                <td>{event.time}</td><td>{event.ip}</td><td translate="no">{event.user}</td><td translate="no">{event.action}</td><td>{event.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
