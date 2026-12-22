// Turns the short list of events of a capture into packets, like a .pcapng file.
// Each packet has fields for the display filter, layers for the details and bytes for the hex view.

const PROTOCOLS = { 21: 'FTP', 22: 'SSH', 23: 'TELNET', 25: 'SMTP', 80: 'HTTP', 110: 'POP', 143: 'IMAP', 8080: 'HTTP' }
const FLAG_NAMES = [['F', 'FIN', 1], ['S', 'SYN', 2], ['R', 'RST', 4], ['P', 'PSH', 8], ['A', 'ACK', 16]]
const BROADCAST = 'ff:ff:ff:ff:ff:ff'
const hex = (n, size = 2) => n.toString(16).padStart(size, '0')
const isLocal = (ip) => /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(ip)

// Every computer gets a steady MAC address. Internet addresses share the one of the router.
function macOf(world, ip) {
  if (world.macs?.[ip]) return world.macs[ip]
  if (ip === '255.255.255.255') return BROADCAST
  if (!isLocal(ip)) return world.macs?.router ?? '02:00:5e:00:00:01'
  return `02:00:5e:${ip.split('.').slice(1).map((n) => hex(Number(n))).join(':')}`
}

const bytesOf = (text) => [...new TextEncoder().encode(text)]
const ipBytes = (ip) => ip.split('.').map(Number)
const macBytes = (mac) => mac.split(':').map((part) => parseInt(part, 16))
const two = (n) => [(n >> 8) & 255, n & 255]
const four = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]

export function buildCapture(world) {
  const packets = []
  const streams = new Map()
  let clock = 0
  let port = 49152
  let ident = 0x1a2b

  function add(packet, wait) {
    // Gaps look natural, but are the same every time.
    clock += wait ?? 0.0004 + ((packets.length * 7919) % 97) / 9000
    packets.push({ no: packets.length + 1, time: clock, ...packet })
  }

  // layers: [title, [[field, value, shown text]]]
  function ip(src, dst, protocol, number, layers, body, options = {}) {
    ident += 1
    const ttl = options.ttl ?? (isLocal(src) ? 64 : 52)
    const length = 20 + body.length
    const smac = options.smac ?? macOf(world, src)
    const dmac = options.dmac ?? macOf(world, dst)
    const all = [
      [`Ethernet II, Src: ${smac}, Dst: ${dmac}`, [['eth.dst', dmac, `Destination: ${dmac}`], ['eth.src', smac, `Source: ${smac}`], ['eth.type', 0x0800, 'Type: IPv4 (0x0800)']]],
      [`Internet Protocol Version 4, Src: ${src}, Dst: ${dst}`, [
        ['ip.len', length, `Total Length: ${length}`], ['ip.id', ident, `Identification: 0x${hex(ident, 4)}`],
        ['ip.ttl', ttl, `Time to Live: ${ttl}`], ['ip.proto', number, `Protocol: ${{ 1: 'ICMP', 6: 'TCP', 17: 'UDP' }[number]} (${number})`],
        ['ip.src', src, `Source Address: ${src}`], ['ip.dst', dst, `Destination Address: ${dst}`],
      ]],
      ...layers,
    ]
    const bytes = [
      ...macBytes(dmac), ...macBytes(smac), 8, 0,
      0x45, 0, ...two(length), ...two(ident), 0x40, 0, ttl, number, 0, 0, ...ipBytes(src), ...ipBytes(dst), ...body,
    ]
    add({ src, dst, protocol, info: options.info, layers: all, bytes, text: options.text ?? '', stream: options.stream, reply: options.reply, object: options.object }, options.wait)
  }

  function udp(src, dst, sport, dport, protocol, info, layers, payload, options = {}) {
    ip(src, dst, protocol, 17, [
      [`User Datagram Protocol, Src Port: ${sport}, Dst Port: ${dport}`, [
        ['udp.srcport', sport, `Source Port: ${sport}`], ['udp.dstport', dport, `Destination Port: ${dport}`], ['udp.length', payload.length + 8, `Length: ${payload.length + 8}`],
      ]],
      ...layers,
    ], [...two(sport), ...two(dport), ...two(payload.length + 8), 0, 0, ...payload], { ...options, info })
  }

  // One TCP connection. send() is used by every protocol that runs over TCP.
  function connect(client, server, cport, sport) {
    const stream = streams.size
    streams.set(stream, true)
    const next = { [client]: 0, [server]: 0 }
    return function send(from, flags, text = '', application = {}) {
      const to = from === client ? server : client
      const [sp, dp] = from === client ? [cport, sport] : [sport, cport]
      const body = application.bytes ?? bytesOf(text)
      const seq = next[from]
      const ack = flags.includes('A') ? next[to] : 0
      const on = FLAG_NAMES.filter(([letter]) => flags.includes(letter))
      const value = on.reduce((sum, [, , bit]) => sum + bit, 0)
      const names = on.map(([, name]) => name).join(', ')
      next[from] += body.length + (/[SF]/.test(flags) ? 1 : 0)
      ip(from, to, application.protocol ?? 'TCP', 6, [
        [`Transmission Control Protocol, Src Port: ${sp}, Dst Port: ${dp}, Seq: ${seq}, Len: ${body.length}`, [
          ['tcp.srcport', sp, `Source Port: ${sp}`], ['tcp.dstport', dp, `Destination Port: ${dp}`],
          ['tcp.stream', stream, `Stream index: ${stream}`], ['tcp.len', body.length, `TCP Segment Len: ${body.length}`],
          ['tcp.seq', seq, `Sequence Number: ${seq} (relative)`], ['tcp.ack', ack, `Acknowledgment Number: ${ack} (relative)`],
          ['tcp.flags', value, `Flags: 0x${hex(value, 3)} (${names})`],
          ...FLAG_NAMES.map(([letter, name, bit]) => [`tcp.flags.${{ P: 'push', A: 'ack', R: 'reset' }[letter] ?? name.toLowerCase()}`, value & bit ? 1 : 0, `  ${name}: ${value & bit ? 'Set' : 'Not set'}`]),
          ['tcp.window_size', 64240, 'Window: 64240'],
        ]],
        ...(application.layers ?? []),
      ], [...two(sp), ...two(dp), ...four(seq), ...four(ack), 0x50, value, 0xfa, 0xf0, 0, 0, 0, 0, ...body], {
        info: application.info ?? `${sp} → ${dp} [${names}] Seq=${seq}${flags.includes('A') ? ` Ack=${ack}` : ''} Win=64240 Len=${body.length}`,
        stream, reply: from === server, text, wait: application.wait, ttl: application.ttl, object: application.object, smac: application.smac, dmac: application.dmac,
      })
    }
  }

  const shake = (send, c, s) => { send(c, 'S'); send(s, 'SA'); send(c, 'A') }
  function finish(send, c, s, end = 'fin') {
    if (end === 'fin') { send(c, 'FA'); send(s, 'FA'); send(c, 'A') }
    if (end === 'rst') send(s, 'RA')
  }

  const KINDS = {
    // who has "ask"? mac answers. Without mac there is no answer.
    arp({ c, ask, mac }) {
      const smac = macOf(world, c)
      arpPacket(1, smac, c, '00:00:00:00:00:00', ask, BROADCAST)
      if (mac !== null) arpPacket(2, mac ?? macOf(world, ask), ask, smac, c, smac)
    },
    // An answer that nobody asked for, as in ARP spoofing.
    arpis({ ip: address, mac, to }) {
      arpPacket(2, mac, address, macOf(world, to), to, macOf(world, to))
    },
    ping({ c, s, n = 4, lost = 0, data = 'abcdefghijklmnopqrstuvwabcdefghi', ttl }) {
      for (let i = 1; i <= n; i++) {
        const text = Array.isArray(data) ? data[i - 1] : data
        for (const [from, to, type, name] of [[c, s, 8, 'request'], [s, c, 0, 'reply']]) {
          if (type === 0 && i > n - lost) continue
          ip(from, to, 'ICMP', 1, [['Internet Control Message Protocol', [
            ['icmp.type', type, `Type: ${type} (Echo (ping) ${name})`], ['icmp.seq', i, `Sequence Number: ${i}`], ['data.len', text.length, `Data (${text.length} bytes): ${text}`],
          ]]], [type, 0, 0, 0, 0, 1, ...two(i), ...bytesOf(text)], { info: `Echo (ping) ${name}  id=0x0001, seq=${i}`, text, ttl: type === 0 ? ttl : undefined, wait: type === 8 ? 1 : 0.012 })
        }
      }
    },
    dns({ c, s, q, a, t = 'A' }) {
      const sport = port++
      const id = 0x3000 + packets.length
      const name = q.split('.').flatMap((label) => [label.length, ...bytesOf(label)])
      const number = { A: 1, MX: 15, TXT: 16, CNAME: 5 }[t]
      const answers = a ? [a].flat() : []
      const query = [['dns.qry.name', q, `Query name: ${q}`], ['dns.qry.type', number, `Query type: ${t} (${number})`]]
      const body = [...two(id), 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, ...name, 0, ...two(number), 0, 1]
      udp(c, s, sport, 53, 'DNS', `Standard query 0x${hex(id, 4)} ${t} ${q}`, [['Domain Name System (query)', [['dns.flags.response', 0, 'Response: Message is a query'], ...query]]], body)
      if (a === null) return
      const code = answers.length ? 0 : 3
      udp(s, c, 53, sport, 'DNS', `Standard query response 0x${hex(id, 4)} ${code ? 'No such name ' : ''}${t} ${q}${answers.map((x) => ` ${t} ${x}`).join('')}`, [['Domain Name System (response)', [
        ['dns.flags.response', 1, 'Response: Message is a response'], ['dns.flags.rcode', code, `Reply code: ${code ? 'No such name (3)' : 'No error (0)'}`], ...query,
        ...answers.map((x) => [t === 'A' ? 'dns.a' : `dns.${t.toLowerCase()}`, x, `Answer: ${q} type ${t} ${x}`]),
      ]]], [...body, ...answers.flatMap((x) => bytesOf(x))])
    },
    dhcp({ mac, ip: address, s, host }) {
      const steps = [['Discover', 1], ['Offer', 2], ['Request', 3], ['ACK', 5]]
      for (const [name, type] of steps) {
        const up = type % 2 === 1 && type !== 5
        udp(up ? '0.0.0.0' : s, '255.255.255.255', up ? 68 : 67, up ? 67 : 68, 'DHCP', `DHCP ${name.padEnd(8)} - Transaction ID 0x5a17c0de`, [[`Dynamic Host Configuration Protocol (${name})`, [
          ['dhcp.option.dhcp', type, `DHCP Message Type: ${name} (${type})`], ['dhcp.hw.mac_addr', mac, `Client MAC address: ${mac}`],
          ...(up ? [['dhcp.option.hostname', host, `Host Name: ${host}`]] : [['dhcp.ip.your', address, `Your (client) IP address: ${address}`], ['dhcp.option.router', s, `Router: ${s}`]]),
        ]]], bytesOf(up ? host : address), { smac: up ? mac : undefined })
      }
    },
    // say: ["c" or "s", text] lines of a conversation
    tcp({ c, s, p, cp, say = [], end, protocol = PROTOCOLS[p], every }) {
      const send = connect(c, s, cp ?? port++, p)
      shake(send, c, s)
      for (const [who, text] of say) {
        const from = who === 'c' ? c : s
        const line = text.split('\r\n')[0].slice(0, 90)
        const [command, ...rest] = line.split(' ')
        const low = (protocol ?? '').toLowerCase()
        const fields = !protocol ? [] : who === 'c'
          ? [[`${low}.request.command`, command, `Request command: ${command}`], [`${low}.request.arg`, rest.join(' '), `Request arg: ${rest.join(' ')}`]]
          : [[`${low}.response.code`, Number(command) || command, `Response: ${line}`]]
        send(from, 'PA', text.endsWith('\n') ? text : `${text}\r\n`, protocol
          ? { protocol, info: `${who === 'c' ? 'Request' : 'Response'}: ${line}`, layers: [[{ FTP: 'File Transfer Protocol (FTP)', SMTP: 'Simple Mail Transfer Protocol', TELNET: 'Telnet', SSH: 'SSH Protocol' }[protocol] ?? protocol, fields]], wait: every }
          : { wait: every })
        send(from === c ? s : c, 'A')
      }
      finish(send, c, s, end)
    },
    http({ c, s, p = 80, host, m = 'GET', path = '/', ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', body = '', ct, head = {}, code = 200, reply = '<html>OK</html>', rct = 'text/html', rhead = {}, size, end, smac, dmac }) {
      const send = connect(c, s, port++, p)
      const via = { smac, dmac }
      const plain = (from, flags) => send(from, flags, '', from === c ? via : {})
      plain(c, 'S'); plain(s, 'SA'); plain(c, 'A')
      const request = [`${m} ${path} HTTP/1.1`, `Host: ${host ?? s}`, `User-Agent: ${ua}`, ...Object.entries(head).map((pair) => pair.join(': ')), ...(body ? [`Content-Type: ${ct ?? 'application/x-www-form-urlencoded'}`, `Content-Length: ${body.length}`] : []), '', body].join('\r\n')
      send(c, 'PA', request, { ...via, protocol: 'HTTP', info: `${m} ${path} HTTP/1.1 ${body ? ' (application/x-www-form-urlencoded)' : ''}`, layers: [['Hypertext Transfer Protocol', [
        ['http.request.method', m, `Request Method: ${m}`], ['http.request.uri', path, `Request URI: ${path}`], ['http.host', host ?? s, `Host: ${host ?? s}`], ['http.user_agent', ua, `User-Agent: ${ua}`],
        ...Object.entries(head).map(([key, value]) => [`http.${key.toLowerCase().replaceAll('-', '_')}`, value, `${key}: ${value}`]),
      ]], ...(body ? [['Form data', [['http.file_data', body, body]]]] : [])] })
      plain(s, 'A')
      const words = { 200: 'OK', 201: 'Created', 301: 'Moved Permanently', 302: 'Found', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error' }[code]
      const length = size ?? reply.length
      send(s, 'PA', [`HTTP/1.1 ${code} ${words}`, `Content-Type: ${rct}`, `Content-Length: ${length}`, ...Object.entries(rhead).map((pair) => pair.join(': ')), '', reply].join('\r\n'), {
        protocol: 'HTTP', info: `HTTP/1.1 ${code} ${words}  (${rct})`, object: { host: host ?? s, name: path.split('?')[0].split('/').pop() || 'index', type: rct, size: length },
        layers: [['Hypertext Transfer Protocol', [['http.response.code', code, `Status Code: ${code}`], ['http.content_type', rct, `Content-Type: ${rct}`], ['http.content_length', length, `Content-Length: ${length}`],
          ...Object.entries(rhead).map(([key, value]) => [`http.${key.toLowerCase().replaceAll('-', '_')}`, value, `${key}: ${value}`])]], ['Line-based text data', [['http.file_data', reply, reply.slice(0, 300)]]]],
      })
      plain(c, 'A')
      if (end !== 'open') { plain(c, 'FA'); plain(s, 'FA'); plain(c, 'A') }
    },
    tls({ c, s, host, version = '1.3', n = 3, p = 443, size = 180 }) {
      const send = connect(c, s, port++, p)
      const protocol = `TLSv${version}`
      const noise = (length, start) => ({ bytes: [...start, ...Array.from({ length }, (_, i) => (i * 73 + packets.length * 31 + 17) % 256)] })
      shake(send, c, s)
      send(c, 'PA', '', { ...noise(40, [22, 3, 1, 0, 200, 1, ...bytesOf(host)]), protocol, info: `Client Hello (SNI=${host})`, layers: [['Transport Layer Security', [['tls.handshake.type', 1, 'Handshake Type: Client Hello (1)'], ['tls.handshake.extensions_server_name', host, `Server Name: ${host}`]]]] })
      send(s, 'PA', '', { ...noise(120, [22, 3, 3, 0, 120, 2]), protocol, info: 'Server Hello, Certificate', layers: [['Transport Layer Security', [['tls.handshake.type', 2, 'Handshake Type: Server Hello (2)'], ['tls.handshake.version', version, `Version: TLS ${version}`]]]] })
      for (let i = 0; i < n; i++) {
        send(i % 2 ? s : c, 'PA', '', { ...noise(size + i * 40, [23, 3, 3]), protocol, info: 'Application Data', layers: [['Transport Layer Security', [['tls.record.content_type', 23, 'Content Type: Application Data (23)']]]] })
      }
      finish(send, c, s)
    },
    // A port scan. open and closed ports answer, silent ones do not. full: finish the handshake.
    scan({ c, s, open = [], closed = [], silent = [], full, flags = 'S' }) {
      for (const p of [...open, ...closed, ...silent].sort((a, b) => ((a * 37) % 101) - ((b * 37) % 101))) {
        const send = connect(c, s, 40000 + (p % 5000), p)
        send(c, flags, '', { ttl: 47 })
        if (silent.includes(p)) continue
        send(s, open.includes(p) ? 'SA' : 'RA')
        if (open.includes(p)) {
          if (full) { send(c, 'A'); send(c, 'RA') } else send(c, 'R')
        }
      }
    },
    flood({ net, s, p, n, wait = 0.0002 }) {
      for (let i = 1; i <= n; i++) {
        const send = connect(`${net}${(i * 53) % 250 + 1}`, s, 1024 + i * 7, p)
        send(`${net}${(i * 53) % 250 + 1}`, 'S', '', { wait })
      }
    },
    udp({ c, s, p, data, cp }) {
      udp(c, s, cp ?? port++, p, 'UDP', `${cp ?? port - 1} → ${p} Len=${data.length}`, [[`Data (${data.length} bytes)`, [['data.text', data, data]]]], bytesOf(data), { text: data })
    },
  }

  function arpPacket(code, smac, sip, tmac, tip, dmac) {
    add({
      src: smac, dst: dmac === BROADCAST ? 'Broadcast' : dmac, protocol: 'ARP',
      info: code === 1 ? `Who has ${tip}? Tell ${sip}` : `${sip} is at ${smac}`, text: '',
      layers: [
        [`Ethernet II, Src: ${smac}, Dst: ${dmac}`, [['eth.dst', dmac, `Destination: ${dmac}`], ['eth.src', smac, `Source: ${smac}`], ['eth.type', 0x0806, 'Type: ARP (0x0806)']]],
        [`Address Resolution Protocol (${code === 1 ? 'request' : 'reply'})`, [
          ['arp.opcode', code, `Opcode: ${code === 1 ? 'request (1)' : 'reply (2)'}`], ['arp.src.hw_mac', smac, `Sender MAC address: ${smac}`], ['arp.src.proto_ipv4', sip, `Sender IP address: ${sip}`],
          ['arp.dst.hw_mac', tmac, `Target MAC address: ${tmac}`], ['arp.dst.proto_ipv4', tip, `Target IP address: ${tip}`],
        ]],
      ],
      bytes: [...macBytes(dmac), ...macBytes(smac), 8, 6, 0, 1, 8, 0, 6, 4, 0, code, ...macBytes(smac), ...ipBytes(sip), ...macBytes(tmac), ...ipBytes(tip)],
    })
  }

  for (const event of world.events) {
    for (let i = 0; i < (event.times ?? 1); i++) {
      if (event.at !== undefined && i === 0) clock = Math.max(clock, event.at)
      if (event.gap && i > 0) clock += event.gap
      KINDS[event.k](event)
    }
  }
  return packets.map(finishPacket)
}

const COMBINED = { 'ip.addr': ['ip.src', 'ip.dst'], 'tcp.port': ['tcp.srcport', 'tcp.dstport'], 'udp.port': ['udp.srcport', 'udp.dstport'], 'eth.addr': ['eth.src', 'eth.dst'] }

function finishPacket(packet) {
  const fields = { 'frame.number': [packet.no], 'frame.len': [packet.bytes.length], 'frame.time_relative': [packet.time], 'frame.protocols': ['eth'] }
  for (const [name, value] of packet.layers.flatMap((layer) => layer[1])) (fields[name] ??= []).push(value)
  for (const [name, parts] of Object.entries(COMBINED)) if (fields[parts[0]]) fields[name] = parts.flatMap((part) => fields[part])
  const protocols = new Set(['frame', 'eth', ...Object.keys(fields).map((name) => name.split('.')[0])])
  if (/^TLS/.test(packet.protocol)) protocols.add('tls').add('ssl')
  protocols.add(packet.protocol.toLowerCase())
  return { ...packet, length: packet.bytes.length, fields, protocols }
}

// ---- Display filters, such as: ip.addr == 10.0.0.5 && (dns || http) ----

const TOKEN = /\s*(?:(&&|\|\||==|!=|>=|<=|[><!(){},~])|"((?:[^"\\]|\\.)*)"|([A-Za-z0-9_.:/-]+))/y
const WORDS = { and: '&&', or: '||', not: '!', eq: '==', ne: '!=', gt: '>', lt: '<', ge: '>=', le: '<=', matches: '~' }
const KNOWN = /^(frame|eth|arp|ip|icmp|tcp|udp|dns|dhcp|http|tls|ssl|ftp|smtp|telnet|ssh|pop|imap|data)$/

function tokens(text) {
  const list = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < text.trimEnd().length) {
    const at = TOKEN.lastIndex
    const match = TOKEN.exec(text)
    if (!match) throw new Error(`"${text.slice(at).trim()[0]}" was not expected here.`)
    if (match[1]) list.push({ sign: match[1] })
    else if (match[2] !== undefined) list.push({ text: match[2].replace(/\\(.)/g, '$1'), quoted: true })
    else list.push(WORDS[match[3].toLowerCase()] ? { sign: WORDS[match[3].toLowerCase()] } : { text: match[3] })
  }
  return list
}

function inNetwork(address, network) {
  const [base, bits] = network.split('/')
  const number = (ip) => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0)
  const size = 2 ** (32 - Number(bits))
  return Math.floor(number(address) / size) === Math.floor(number(base) / size)
}

function same(value, wanted) {
  if (typeof value === 'number') return value === Number(wanted)
  if (/^[\d.]+\/\d+$/.test(wanted) && /^[\d.]+$/.test(value)) return inNetwork(value, wanted)
  return String(value).toLowerCase() === wanted.toLowerCase()
}

// Gives a function that says if a packet passes. Throws an error for a filter that is not valid.
export function compileFilter(text) {
  const list = tokens(text)
  let at = 0
  const take = (sign) => (list[at]?.sign === sign ? ++at : 0)
  const need = (what) => {
    const token = list[at++]
    if (!token || token.sign) throw new Error(`${what} is missing.`)
    return token.text
  }

  function either() {
    let left = both()
    while (take('||')) { const [a, b] = [left, both()]; left = (packet) => a(packet) || b(packet) }
    return left
  }
  function both() {
    let left = one()
    while (take('&&')) { const [a, b] = [left, one()]; left = (packet) => a(packet) && b(packet) }
    return left
  }
  function one() {
    if (take('!')) { const inner = one(); return (packet) => !inner(packet) }
    if (take('(')) {
      const inner = either()
      if (!take(')')) throw new Error('A closing ) is missing.')
      return inner
    }
    const quoted = list[at]?.quoted
    const name = need('A field or protocol').toLowerCase()
    if (quoted || !KNOWN.test(name.split('.')[0]) || /\.$/.test(name)) throw new Error(`"${name}" is not a known field or protocol.`)
    const values = (packet) => packet.fields[name] ?? []
    const sign = list[at]?.sign
    if (['==', '!=', '>', '<', '>=', '<='].includes(sign)) {
      at += 1
      if (!name.includes('.')) throw new Error(`Use a field of ${name}, such as ${name}.${name === 'ip' ? 'addr' : 'port'}.`)
      const wanted = need('A value')
      if (sign === '==') return (packet) => values(packet).some((value) => same(value, wanted))
      if (sign === '!=') return (packet) => values(packet).length > 0 && !values(packet).some((value) => same(value, wanted))
      const limit = Number(wanted)
      if (Number.isNaN(limit)) throw new Error(`"${wanted}" is not a number.`)
      const compare = { '>': (n) => n > limit, '<': (n) => n < limit, '>=': (n) => n >= limit, '<=': (n) => n <= limit }[sign]
      return (packet) => values(packet).some(compare)
    }
    const word = list[at]?.text?.toLowerCase()
    if (word === 'contains' || sign === '~') {
      at += 1
      const wanted = need('A text')
      let test = (value) => value.includes(wanted)
      if (sign === '~') {
        const pattern = new RegExp(wanted, 'i')
        test = (value) => pattern.test(value)
      }
      if (!name.includes('.')) return (packet) => packet.protocols.has(name) && test(packet.bytes.map((byte) => String.fromCharCode(byte)).join(''))
      return (packet) => values(packet).some((value) => test(String(value)))
    }
    if (word === 'in' && list[at + 1]?.sign === '{') {
      at += 2
      const wanted = []
      while (!take('}')) { wanted.push(need('A value or }')); take(',') }
      return (packet) => values(packet).some((value) => wanted.some((item) => same(value, item)))
    }
    // http.request is true for every packet that has a field such as http.request.method.
    return (packet) => (name.includes('.')
      ? values(packet).length > 0 || Object.keys(packet.fields).some((field) => field.startsWith(`${name}.`))
      : packet.protocols.has(name))
  }

  if (list.length === 0) return () => true
  const result = either()
  if (at < list.length) throw new Error(`"${list[at].text ?? list[at].sign}" was not expected here. Use && or || between two parts.`)
  return result
}

// ---- Statistics ----

export function protocolCounts(packets) {
  const counts = new Map()
  for (const { protocol, length } of packets) {
    const row = counts.get(protocol) ?? { name: protocol, packets: 0, bytes: 0 }
    row.packets += 1
    row.bytes += length
    counts.set(protocol, row)
  }
  return [...counts.values()].sort((a, b) => b.packets - a.packets)
}

export function conversations(packets) {
  const pairs = new Map()
  for (const { fields, length } of packets) {
    if (!fields['ip.src']) continue
    const [a, b] = [fields['ip.src'][0], fields['ip.dst'][0]]
    const key = [a, b].sort().join(' ')
    const row = pairs.get(key) ?? { a, b, packets: 0, bytes: 0, sent: 0, received: 0 }
    row.packets += 1
    row.bytes += length
    row[a === row.a ? 'sent' : 'received'] += length
    pairs.set(key, row)
  }
  return [...pairs.values()].sort((a, b) => b.bytes - a.bytes)
}

export function endpoints(packets) {
  const all = new Map()
  for (const { fields, length } of packets) {
    for (const address of fields['ip.addr'] ?? []) {
      const row = all.get(address) ?? { address, packets: 0, bytes: 0 }
      row.packets += 1
      row.bytes += length
      all.set(address, row)
    }
  }
  return [...all.values()].sort((a, b) => b.packets - a.packets)
}
