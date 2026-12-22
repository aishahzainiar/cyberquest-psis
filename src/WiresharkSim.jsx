/** @jsxImportSource react */
// This tool stays in English, like the real one.
import { useMemo, useState } from 'react'
import { buildCapture, compileFilter, conversations, endpoints, protocolCounts } from './lib/capture'
import { hexRows } from './lib/evidence'
import { useWork } from './lib/useWork'

const EXAMPLES = ['dns', 'http', 'ip.addr == 192.168.1.10', 'tcp.port == 80', 'http.request.method == "POST"', 'tcp.flags.syn == 1 && tcp.flags.ack == 0', 'frame contains "password"', 'frame.len > 500']

const rowClass = (packet) => {
  if (packet.fields['tcp.flags.reset']?.[0]) return 'reset'
  return { HTTP: 'http', DNS: 'dns', ARP: 'arp', ICMP: 'icmp', TCP: 'tcp' }[packet.protocol] ?? 'other'
}

export default function WiresharkSim({ world, onState }) {
  const packets = useMemo(() => buildCapture(world), [world])
  const report = useWork(onState)
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [picked, setPicked] = useState(null)
  const [panel, setPanel] = useState(null) // 'help', 'protocols', 'conversations', 'endpoints', 'objects' or a stream number

  const problem = useMemo(() => {
    try { compileFilter(text); return '' } catch (error) { return error.message }
  }, [text])
  const shown = useMemo(() => packets.filter(compileFilter(applied)), [packets, applied])
  const packet = shown.find((item) => item.no === picked)

  function apply(filter) {
    const list = packets.filter(compileFilter(filter))
    setText(filter)
    setApplied(filter)
    report({ shown: filter.trim() ? list.map((item) => item.no).join(',') : '' })
  }

  function submit(event) {
    event.preventDefault()
    if (!problem) apply(text)
  }

  function follow() {
    setPanel(packet.stream)
    apply(`tcp.stream == ${packet.stream}`)
    report({ stream: String(packet.stream) })
  }

  return (
    <div className="sim sim-wireshark">
      <div className="sim-tools" role="toolbar" aria-label="Tools">
        <button type="button" disabled={packet?.stream === undefined} onClick={follow}>Follow TCP Stream</button>
        {[['protocols', 'Protocol Hierarchy'], ['conversations', 'Conversations'], ['endpoints', 'Endpoints'], ['objects', 'HTTP Objects'], ['help', 'Filter Help']].map(([id, name]) => (
          <button type="button" key={id} aria-pressed={panel === id} onClick={() => setPanel(panel === id ? null : id)}>{name}</button>
        ))}
      </div>
      <form className={`sim-filter ${text.trim() ? (problem ? 'bad' : 'good') : ''}`} onSubmit={submit}>
        <input aria-label="Display filter" placeholder="Apply a display filter, such as: dns" value={text} autoComplete="off" autoCapitalize="off" spellCheck="false" onChange={(event) => setText(event.target.value)} />
        <button disabled={Boolean(problem)}>Apply</button>
        <button type="button" onClick={() => apply('')}>Clear</button>
      </form>
      {problem && <p className="sim-note bad" role="status">{problem}</p>}

      {panel !== null && <CapturePanel panel={panel} packets={packets} onClose={() => setPanel(null)} onFilter={(filter) => { setPanel(null); apply(filter) }} />}

      <div className="sim-table packets" tabIndex="0" role="region" aria-label="Packet list">
        <table>
          <thead><tr><th>No.</th><th>Time</th><th>Source</th><th>Destination</th><th>Protocol</th><th>Length</th><th>Info</th></tr></thead>
          <tbody>
            {shown.map((item) => (
              <tr key={item.no} className={`${rowClass(item)} ${item === packet ? 'picked' : ''}`} onClick={() => setPicked(item.no)}>
                <td><button type="button" aria-label={`Open packet ${item.no}`} aria-pressed={item === packet}>{item.no}</button></td>
                <td>{item.time.toFixed(6)}</td><td>{item.src}</td><td>{item.dst}</td><td>{item.protocol}</td><td>{item.length}</td><td>{item.info}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="sim-note">No packets match this filter.</p>}
      </div>
      <p className="sim-status" role="status">Packets: {packets.length} · Displayed: {shown.length} ({((shown.length / packets.length) * 100).toFixed(1)}%)</p>

      {packet ? (
        <div className="sim-split">
          <div className="sim-pane" aria-label="Packet details" role="region" tabIndex="0">
            <details open><summary>Frame {packet.no}: {packet.length} bytes on wire</summary><ul><li>Time since start: {packet.time.toFixed(6)} seconds</li><li>Frame Number: {packet.no}</li><li>Frame Length: {packet.length} bytes</li></ul></details>
            {packet.layers.map(([title, rows], i) => (
              <details key={`${packet.no}-${i}`} open={i >= 1}>
                <summary>{title}</summary>
                <ul>{rows.map(([field, , shownText], k) => <li key={k} title={field}>{shownText}</li>)}</ul>
              </details>
            ))}
          </div>
          <HexView bytes={packet.bytes} />
        </div>
      ) : <p className="sim-note">Click a packet to see its details and bytes.</p>}
    </div>
  )
}

export function HexView({ bytes }) {
  return (
    <div className="sim-pane sim-hex" role="region" aria-label="Bytes" tabIndex="0">
      {hexRows(bytes).map((row) => <p key={row.offset}><i>{row.offset}</i><span>{row.hex}</span><b>{row.text}</b></p>)}
    </div>
  )
}

function CapturePanel({ panel, packets, onClose, onFilter }) {
  const titles = { protocols: 'Protocol Hierarchy', conversations: 'Conversations (IPv4)', endpoints: 'Endpoints (IPv4)', objects: 'HTTP Objects', help: 'Display filters' }
  return (
    <section className="sim-panel">
      <div className="sim-panel-top"><h3>{titles[panel] ?? `Follow TCP Stream ${panel}`}</h3><button type="button" onClick={onClose}>Close</button></div>
      {panel === 'help' && (
        <>
          <p>Compare with ==, !=, &gt;, &lt;, contains. Join with &amp;&amp; and ||. Turn around with !</p>
          <div className="sim-examples">{EXAMPLES.map((example) => <button type="button" key={example} onClick={() => onFilter(example)}><code>{example}</code></button>)}</div>
          <p>More fields: ip.src, ip.dst, eth.src, tcp.stream, udp.port, dns.qry.name, dns.flags.response, http.host, http.request.uri, http.user_agent, http.response.code, icmp.type, arp.opcode, tls.handshake.extensions_server_name, frame.number</p>
        </>
      )}
      {panel === 'protocols' && <Rows head={['Protocol', 'Packets', 'Percent', 'Bytes']} rows={protocolCounts(packets).map((row) => [row.name, row.packets, `${((row.packets / packets.length) * 100).toFixed(1)}%`, row.bytes])} />}
      {panel === 'conversations' && <Rows head={['Address A', 'Address B', 'Packets', 'Bytes', 'Bytes A → B', 'Bytes B → A']} rows={conversations(packets).map((row) => [row.a, row.b, row.packets, row.bytes, row.sent, row.received])} />}
      {panel === 'endpoints' && <Rows head={['Address', 'Packets', 'Bytes']} rows={endpoints(packets).map((row) => [row.address, row.packets, row.bytes])} />}
      {panel === 'objects' && <Rows head={['Packet', 'Host', 'Content type', 'Size', 'File name']} rows={packets.filter((item) => item.object).map((item) => [item.no, item.object.host, item.object.type, item.object.size, item.object.name])} />}
      {typeof panel === 'number' && (
        <div className="sim-stream" tabIndex="0" role="region" aria-label="Stream">
          {packets.filter((item) => item.stream === panel && item.text).map((item) => <pre key={item.no} className={item.reply ? 'server' : 'client'}>{item.text}</pre>)}
          {!packets.some((item) => item.stream === panel && item.text) && <p>This stream has no readable text. It is empty or encrypted.</p>}
        </div>
      )}
    </section>
  )
}

export function Rows({ head, rows }) {
  return (
    <div className="sim-table" tabIndex="0" role="region" aria-label={head.join(', ')}>
      <table>
        <thead><tr>{head.map((cell) => <th key={cell}>{cell}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, k) => <td key={k}>{typeof cell === 'number' ? cell.toLocaleString('en-GB') : cell}</td>)}</tr>)}</tbody>
      </table>
      {rows.length === 0 && <p className="sim-note">Nothing here.</p>}
    </div>
  )
}
