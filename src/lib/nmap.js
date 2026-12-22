// A small copy of nmap that scans the pretend network of a lab, never a real one.
// Hosts: { ip, name, mac, vendor, down, noping, os, hops, ports: [[port, state, service, version, { script: output }]], udp: [...] }

const TOP = [80, 23, 443, 21, 22, 25, 3389, 110, 445, 139, 143, 53, 135, 3306, 8080, 1723, 111, 995, 993, 5900, 1025, 587, 8888, 199, 1720, 465, 548, 113, 81, 6001, 10000, 514, 5060, 179, 1026, 2000, 8443, 8000, 32768, 554, 26, 1433, 49152, 2001, 515, 8008, 49154, 1027, 5666, 646, 5000, 5631, 631, 49153, 8081, 2049, 88, 79, 5800, 106, 2121, 1110, 49155, 6000, 513, 990, 5357, 427, 49156, 543, 544, 5101, 144, 7, 389, 8009, 3128, 444, 9999, 5009, 7070, 5190, 3000, 5432, 1900, 3986, 13, 1029, 9, 5051, 6646, 49157, 1028, 873, 1755, 2717, 4899, 9100, 119, 37, 6379, 27017]
const TOP_UDP = [631, 161, 137, 123, 138, 1434, 445, 135, 67, 53, 139, 500, 68, 520, 1900, 4500, 514, 49152, 162, 69]
const SAFE_SCRIPTS = ['http-title', 'http-server-header', 'ssh-hostkey', 'ssl-cert', 'ftp-anon', 'smb-os-discovery', 'http-robots.txt', 'mysql-info', 'http-methods']

export const NMAP_HELP = `Nmap practice simulator. Usage: nmap [options] target

TARGETS   10.0.0.5   10.0.0.0/24   10.0.0.1-20   10.0.0.5,9   server.example
  --exclude <ip>     leave out a host
HOST DISCOVERY
  -sL                only list the targets
  -sn                ping scan: which hosts are up?
  -Pn                skip the ping, and treat every host as up
PORTS AND SCANS
  -p 22,80  -p 1-1000  -p-      choose ports (-p- is all 65535)
  -F                 fast: the 100 most common ports
  --top-ports <n>    the n most common ports
  -sS   TCP SYN scan (default)       -sT   TCP connect scan
  -sA   ACK scan: is there a firewall?   -sU   UDP scan
  --open             show only open ports
  --reason           show why a port has its state
DETAILS
  -sV                version of each service
  -O                 operating system
  -sC  --script <name>   run scripts, such as http-title, ftp-anon, vuln
  -A                 -sV, -O, -sC and traceroute together
OTHER
  -T0 to -T5  timing     -n  no DNS     -v  more output
  -oN <file>  save the result    -iL <file>  read targets from a file

Other commands: ls, cat <file>, clear, help`

const number = (ip) => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0)
const address = (n) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join('.')

function targetsOf(world, text) {
  const host = world.hosts.find((item) => item.name === text)
  if (host) return [host.ip]
  const network = text.match(/^(\d+\.\d+\.\d+\.\d+)\/(\d+)$/)
  if (network) {
    const bits = Number(network[2])
    if (bits < 22 || bits > 32) throw new Error('This simulator scans networks from /22 to /32.')
    const size = 2 ** (32 - bits)
    const first = Math.floor(number(network[1]) / size) * size
    return Array.from({ length: size }, (_, i) => address(first + i))
  }
  const parts = text.split('.')
  if (parts.length !== 4 || !parts.every((part) => /^[\d,-]+$/.test(part))) throw new Error(`Failed to resolve "${text}".`)
  const lists = parts.map((part) => numbers(part, 255))
  return lists.reduce((all, list) => all.flatMap((start) => list.map((n) => (start === null ? `${n}` : `${start}.${n}`))), [null])
}

function numbers(text, most) {
  return text.split(',').flatMap((part) => {
    const match = part.match(/^(\d*)(-?)(\d*)$/)
    if (!match || part === '') throw new Error(`"${text}" is not a valid list of numbers.`)
    const from = match[1] === '' ? 1 : Number(match[1])
    const to = match[2] ? (match[3] === '' ? most : Number(match[3])) : from
    if (from > to || to > most) throw new Error(`"${part}" is not a valid range.`)
    return Array.from({ length: to - from + 1 }, (_, i) => from + i)
  })
}

const VALUES = new Set(['-p', '--top-ports', '--script', '-oN', '-iL', '--exclude'])
const FLAGS = new Set(['-sL', '-sn', '-Pn', '-F', '-sS', '-sT', '-sA', '-sU', '-sV', '-O', '-sC', '-A', '--open', '--reason', '-n', '-v', '-vv', '--traceroute'])

function parse(words) {
  const options = {}
  const targets = []
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const [name, inline] = word.startsWith('--') ? word.split('=') : [word]
    if (/^-p.+/.test(word)) options['-p'] = word.slice(2)
    else if (/^-T[0-5]$/.test(word)) options['-T'] = word
    else if (/^-s[STUVCAnL]{2,}$/.test(word)) for (const letter of word.slice(2)) options[`-s${letter}`] = true
    else if (VALUES.has(name)) {
      const value = inline ?? words[++i]
      if (value === undefined) throw new Error(`Option ${name} needs a value.`)
      options[name] = value
    } else if (FLAGS.has(word)) options[word] = true
    else if (word.startsWith('-')) throw new Error(`Option "${word}" is not in this simulator. Type help to see what you can use.`)
    else targets.push(word)
  }
  if (options['-A']) Object.assign(options, { '-sV': true, '-O': true, '-sC': true, '--traceroute': true })
  return { options, targets }
}

function portList(options, most) {
  if (options['-p'] !== undefined) return options['-p'] === '-' ? 'all' : new Set(numbers(options['-p'].replace(/[TU]:/g, ''), 65535))
  if (options['--top-ports'] !== undefined) {
    const n = Number(options['--top-ports'])
    if (!Number.isInteger(n) || n < 1) throw new Error('--top-ports needs a number above 0.')
    return n > most.length ? 'common' : new Set(most.slice(0, n))
  }
  return options['-F'] ? new Set(most) : 'common'
}

// The 1000 common ports are the well-known list and everything below 1024 that a lab uses.
const inList = (list, port, most) => list === 'all' || (list === 'common' ? port < 1024 || most.includes(port) : list.has(port))
const listSize = (list) => (list === 'all' ? 65535 : list === 'common' ? 1000 : list.size)

function table(rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => String(row[i]).length)))
  return rows.map((row) => row.map((cell, i) => (i === row.length - 1 ? cell : String(cell).padEnd(widths[i]))).join(' ').trimEnd())
}

function scanPorts(host, options, udp) {
  const most = udp ? TOP_UDP : TOP
  const list = portList(options, most)
  const all = (udp ? host.udp : host.ports) ?? []
  const rest = host.rest ?? 'closed'
  let ports = all.filter(([port]) => inList(list, port, most))
  if (options['-sA'] && !udp) ports = ports.map(([port, state, service]) => [port, state === 'filtered' ? 'filtered' : 'unfiltered', service])
  const lines = []
  const hidden = listSize(list) - ports.length
  const shown = options['--open'] ? ports.filter((port) => port[1].startsWith('open')) : ports
  const kind = udp ? 'udp' : 'tcp'
  const restName = options['-sA'] && rest === 'closed' ? 'unfiltered' : rest
  if (!options['--open'] && hidden > 0) {
    if (shown.length === 0) lines.push(`All ${hidden} scanned ports on ${label(host)} are in ignored states.`)
    lines.push(`Not shown: ${hidden} ${restName} ${kind} ports (${restName === 'filtered' ? 'no-response' : udp ? 'port-unreach' : 'reset'})`)
  }
  if (shown.length === 0) return lines
  const reasons = { open: options['-sT'] ? 'syn-ack' : udp ? 'udp-response' : 'syn-ack', closed: udp ? 'port-unreach' : 'reset', filtered: 'no-response', unfiltered: 'reset', 'open|filtered': 'no-response' }
  const head = ['PORT', 'STATE', 'SERVICE', ...(options['--reason'] ? ['REASON'] : []), ...(options['-sV'] ? ['VERSION'] : [])]
  const rows = table([head, ...shown.map(([port, state, service, version]) => [
    `${port}/${kind}`, state, service, ...(options['--reason'] ? [reasons[state]] : []), ...(options['-sV'] ? [state === 'open' ? version ?? '' : ''] : []),
  ])])
  lines.push(rows[0])
  const wanted = options['--script']?.split(',')
  shown.forEach(([, state, , , scripts], i) => {
    lines.push(rows[i + 1])
    if (state !== 'open' || !scripts) return
    for (const [name, output] of Object.entries(scripts)) {
      const run = (options['-sC'] && SAFE_SCRIPTS.includes(name)) || wanted?.some((item) => item === name || (item === 'vuln' && /vuln|cve/.test(name)) || (item === 'default' && SAFE_SCRIPTS.includes(name)) || (item.endsWith('*') && name.startsWith(item.slice(0, -1))))
      if (!run) continue
      const [first, ...more] = output.split('\n')
      lines.push(more.length ? `| ${name}: ${first}` : `|_${name}: ${first}`)
      more.forEach((text, k) => lines.push(`${k === more.length - 1 ? '|_' : '| '} ${text}`))
    }
  })
  return lines
}

const label = (host, names = true) => (names && host.name ? `${host.name} (${host.ip})` : host.ip)

function scan(world, words, files) {
  const { options, targets } = parse(words)
  if (options['-iL']) {
    if (files[options['-iL']] === undefined) throw new Error(`Failed to open input file ${options['-iL']}.`)
    targets.push(...files[options['-iL']].split(/\s+/).filter(Boolean))
  }
  if (targets.length === 0) throw new Error('WARNING: No targets were specified, so 0 hosts scanned.')
  const out = options['--exclude'] ? new Set(options['--exclude'].split(',').flatMap((text) => targetsOf(world, text))) : new Set()
  const ips = [...new Set(targets.flatMap((text) => targetsOf(world, text)))].filter((ip) => !out.has(ip))
  if (ips.length > 1024) throw new Error('That is more than 1024 addresses. Choose a smaller target.')
  const allowed = targetsOf(world, world.network)
  const outside = ips.find((ip) => !allowed.includes(ip) && !world.hosts.some((host) => host.ip === ip))
  if (outside) throw new Error(`${outside} is outside the network that you may scan (${world.network}). Scan only what you have permission for.`)

  const lines = ['Starting Nmap 7.95 ( practice simulator )']
  const names = !options['-n']
  const find = (ip) => world.hosts.find((host) => host.ip === ip) ?? { ip, down: true }
  if (options['-sL']) {
    for (const ip of ips) lines.push(`Nmap scan report for ${label(find(ip), names)}`)
    lines.push(`Nmap done: ${ips.length} IP address${ips.length === 1 ? '' : 'es'} (0 hosts up) scanned in 0.05 seconds`)
    return { lines, options }
  }

  let up = 0
  for (const ip of ips) {
    const host = find(ip)
    if (host.down ? !(options['-Pn'] && ips.length === 1) : host.noping && !options['-Pn']) continue
    up += 1
    lines.push(`Nmap scan report for ${label(host, names)}`)
    lines.push(host.down || (host.noping && options['-Pn']) ? 'Host is up.' : `Host is up (0.00${(number(ip) % 8) + 1}s latency).`)
    if (host.down) {
      lines.push('All 1000 scanned ports are in ignored states.', 'Not shown: 1000 filtered tcp ports (no-response)', '')
      continue
    }
    if (!options['-sn']) {
      if (!options['-sU'] || options['-sS'] || options['-sT']) lines.push(...scanPorts(host, options, false))
      if (options['-sU']) lines.push(...scanPorts(host, options, true))
    }
    if (host.mac) lines.push(`MAC Address: ${host.mac.toUpperCase()} (${host.vendor ?? 'Unknown'})`)
    if (options['-O'] && !options['-sn']) lines.push(host.os ? `OS details: ${host.os}` : 'Too many fingerprints match this host to give specific OS details')
    if (options['--traceroute']) {
      const hops = host.hops ?? []
      lines.push(`Network Distance: ${hops.length + 1} hop${hops.length ? 's' : ''}`, 'TRACEROUTE', 'HOP RTT     ADDRESS', ...[...hops, label(host, names)].map((hop, i) => `${String(i + 1).padEnd(3)} ${(0.8 + i * 1.7).toFixed(2)} ms ${hop}`))
    }
    lines.push('')
  }
  if (up === 0) lines.push('Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn')
  const seconds = options['-p'] === '-' ? 48.21 : options['-sV'] ? 11.37 : options['-sn'] ? 2.41 : 3.18
  lines.push(`Nmap done: ${ips.length} IP address${ips.length === 1 ? '' : 'es'} (${up} host${up === 1 ? '' : 's'} up) scanned in ${seconds} seconds`)
  return { lines, options }
}

// The same shape as createShell, so the lab terminal can use it.
export function createNmap(world) {
  const files = { ...world.files }
  const state = {}
  const commands = {
    help: () => NMAP_HELP,
    ls: () => Object.keys(files).sort().join('  '),
    cat: ([name]) => files[name] ?? `cat: ${name ?? ''}: No such file`,
    nmap(words) {
      if (words.length === 0 || words[0] === '-h' || words[0] === '--help') return NMAP_HELP
      const { lines, options } = scan(world, words, files)
      const output = lines.join('\n').replaceAll('\n\n\n', '\n\n')
      if (options['-oN']) {
        files[options['-oN']] = `# Nmap 7.95 scan: nmap ${words.join(' ')}\n${output}`
        state[`saved:${options['-oN']}`] = /open/.test(output) ? 'with open ports' : 'no open ports'
      }
      return output
    },
  }
  return {
    prompt: () => `${world.user ?? 'student'}@scanner:~$`,
    run(line) {
      const [name, ...words] = line.trim().replace(/^sudo\s+/, '').split(/\s+/)
      if (!Object.hasOwn(commands, name)) return { output: `${name}: command not found. Type help to see the commands.`, error: true }
      try {
        return { output: commands[name](words) }
      } catch (error) {
        return { output: error.message, error: true }
      }
    },
    state: () => ({ ...state }),
    complete(line) {
      const words = line.split(' ')
      const last = words.pop()
      const matches = (words.length ? Object.keys(files) : Object.keys(commands)).filter((item) => last && item.startsWith(last))
      return matches.length === 1 ? [...words, matches[0]].join(' ') : line
    },
  }
}
