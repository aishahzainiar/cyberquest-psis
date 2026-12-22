import { sha256 } from './sha256.js'

// A pretend Linux terminal. Files, computers and programs exist only in the lab's
// world, so nothing here can touch a real computer or network.

export const HELP = {
  ls: 'ls [-l] [-a] [folder]      show files (-l details, -a hidden files too)',
  cd: 'cd <folder>                go into a folder (cd .. goes back, cd goes home)',
  pwd: 'pwd                        show the folder you are in',
  cat: 'cat <file>                 show what is inside a file',
  head: 'head [-n 5] <file>         show the first lines',
  tail: 'tail [-n 5] <file>         show the last lines',
  grep: 'grep [-i] [-c] [-v] <word> <file>   show the lines that contain a word',
  wc: 'wc -l <file>               count the lines of a file',
  cp: 'cp <file> <new place>      copy a file',
  chmod: 'chmod <mode> <file>        change who can use a file, for example chmod 600 a.txt',
  sha256sum: 'sha256sum <file>           show the SHA-256 fingerprint of a file',
  ping: 'ping <address>             check if a computer answers',
  nmap: 'nmap [-sV] <address>       find open ports (-sV shows versions)',
  crack: 'crack <hash file> <word list>   try every word against the hashes',
  ps: 'ps                         show the running programs',
  kill: 'kill <pid>                 stop a program',
  ip: 'ip link [set eth0 down|up] show or change the network connection',
  whoami: 'whoami                     show your user name',
  clear: 'clear                      clean the screen',
  help: 'help                       show this list',
}

const fail = (message) => { throw new Error(message) }

export function createShell(world) {
  const home = world.home ?? '/home/student'
  const user = world.user ?? 'student'
  const files = new Map(Object.entries(world.files ?? {}).map(([path, file]) => [
    path, typeof file === 'string' ? { content: file, mode: '644' } : { mode: '644', ...file },
  ]))
  const programs = (world.programs ?? []).map((program) => ({ ...program, running: true }))
  const hosts = world.hosts ?? {}
  let folder = home
  let network = 'up'

  const isFolder = (path) => path === '/' || [...files.keys()].some((name) => name.startsWith(`${path}/`))

  function resolve(name = '') {
    const full = name === '~' || name.startsWith('~/') ? home + name.slice(1) : name.startsWith('/') ? name : `${folder}/${name}`
    const parts = []
    for (const part of full.split('/')) {
      if (part === '..') parts.pop()
      else if (part && part !== '.') parts.push(part)
    }
    return `/${parts.join('/')}`
  }

  function getFile(name, command) {
    if (!name) fail(`${command}: type a file name too. Example: ${command} notes.txt`)
    const path = resolve(name)
    if (isFolder(path)) fail(`${command}: ${name}: Is a folder`)
    return files.get(path) ?? fail(`${command}: ${name}: No such file. Type ls to see the files here.`)
  }

  function children(path) {
    const start = path === '/' ? '/' : `${path}/`
    const names = new Map()
    for (const name of files.keys()) {
      if (!name.startsWith(start)) continue
      const [first, ...rest] = name.slice(start.length).split('/')
      if (rest.length) names.set(first, null)
      else names.set(first, files.get(name))
    }
    return [...names].sort(([a], [b]) => a.localeCompare(b))
  }

  function letters(mode) {
    return [...mode].map((digit) => (digit & 4 ? 'r' : '-') + (digit & 2 ? 'w' : '-') + (digit & 1 ? 'x' : '-')).join('')
  }

  function newMode(mode, change) {
    if (/^0?[0-7]{3}$/.test(change)) return change.slice(-3)
    const digits = [...mode].map(Number)
    for (const part of change.split(',')) {
      const [, who, sign, rights] = part.match(/^([ugoa]*)([+=-])([rwx]*)$/) ?? fail(`chmod: ${change}: not a mode. Example: chmod 600 file.txt`)
      const value = [...new Set(rights)].reduce((sum, right) => sum + { r: 4, w: 2, x: 1 }[right], 0)
      ;['u', 'g', 'o'].forEach((name, i) => {
        if (who && !who.includes('a') && !who.includes(name)) return
        digits[i] = sign === '+' ? digits[i] | value : sign === '-' ? digits[i] & ~value : value
      })
    }
    return digits.join('')
  }

  const lines = (text) => (text === '' ? [] : text.replace(/\n$/, '').split('\n'))

  // Text for commands that read a file or the output of the command before the pipe.
  function readInput(names, input, command) {
    if (names.length === 0 && input !== null) return input
    if (names.length === 0) getFile('', command)
    return names.map((name) => getFile(name, command).content.replace(/\n?$/, '\n')).join('')
  }

  function part(args, input, command) {
    let count = 10
    const names = []
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-n') count = Number(args[++i])
      else if (/^-\d+$/.test(args[i])) count = Number(args[i].slice(1))
      else names.push(args[i])
    }
    if (!Number.isInteger(count) || count < 1) fail(`${command}: type a number after -n`)
    const all = lines(readInput(names, input, command))
    return (command === 'head' ? all.slice(0, count) : all.slice(-count)).join('\n')
  }

  function findHosts(target, command) {
    if (!target) fail(`${command}: type an address too. Example: ${command} 192.0.2.10`)
    if (network === 'down') fail(`${command}: the network is disconnected`)
    const range = target.match(/^(\d+\.\d+\.\d+)\.0\/24$/)
    return Object.entries(hosts).filter(([address, host]) =>
      (range ? address.startsWith(`${range[1]}.`) : address === target || host.name === target))
  }

  const commands = {
    help: () => `Commands you can use:\n${Object.values(HELP).join('\n')}\n\nTip: press ↑ for the last command and Tab to finish a file name.\nUse | to send the output of one command to another.`,
    whoami: () => user,
    pwd: () => folder,
    echo: (args) => args.join(' '),
    cd(args) {
      const path = args[0] ? resolve(args[0]) : home
      if (!isFolder(path)) fail(`cd: ${args[0]}: ${files.has(path) ? 'This is a file. Use cat to read it.' : 'No such folder'}`)
      folder = path
      return ''
    },
    ls(args) {
      const flags = args.filter((arg) => arg.startsWith('-')).join('')
      const target = args.find((arg) => !arg.startsWith('-'))
      const path = resolve(target)
      const list = files.has(path) ? [[target, files.get(path)]]
        : isFolder(path) ? children(path) : fail(`ls: ${target}: No such file or folder`)
      const shown = list.filter(([name]) => files.has(path) || flags.includes('a') || !name.startsWith('.'))
      if (!flags.includes('l')) return shown.map(([name, file]) => (file ? name : `${name}/`)).join('   ')
      return shown.map(([name, file]) => (file
        ? `-${letters(file.mode)}  ${user}  ${String(file.content.length).padStart(6)}  ${name}`
        : `drwxr-xr-x  ${user}  ${'-'.padStart(6)}  ${name}/`)).join('\n')
    },
    cat: (args, input) => readInput(args, input, 'cat').replace(/\n$/, ''),
    head: (args, input) => part(args, input, 'head'),
    tail: (args, input) => part(args, input, 'tail'),
    grep(args, input) {
      const flags = args.filter((arg) => /^-[icvn]+$/.test(arg)).join('')
      const [word, ...names] = args.filter((arg) => !/^-[icvn]+$/.test(arg))
      if (!word) fail('grep: type a word and a file. Example: grep ERROR system.log')
      const low = (text) => (flags.includes('i') ? text.toLowerCase() : text)
      const found = lines(readInput(names, input, 'grep'))
        .map((line, i) => [line, i + 1])
        .filter(([line]) => low(line).includes(low(word)) !== flags.includes('v'))
      if (flags.includes('c')) return String(found.length)
      return found.map(([line, number]) => (flags.includes('n') ? `${number}:${line}` : line)).join('\n')
    },
    wc(args, input) {
      const names = args.filter((arg) => arg !== '-l')
      return `${lines(readInput(names, input, 'wc')).length} ${names.length ? `lines in ${names.join(' ')}` : 'lines'}`
    },
    cp(args) {
      if (args.length !== 2) fail('cp: type two names. Example: cp backup/a.txt documents/a.txt')
      const source = getFile(args[0], 'cp')
      let target = resolve(args[1])
      if (isFolder(target)) target += `/${args[0].split('/').pop()}`
      else if (!isFolder(target.slice(0, target.lastIndexOf('/')) || '/')) fail(`cp: ${args[1]}: No such folder`)
      files.set(target, { ...source, mode: files.get(target)?.mode ?? source.mode })
      return `Copied to ${target}`
    },
    chmod(args) {
      if (args.length < 2) fail('chmod: type a mode and a file. Example: chmod 600 file.txt')
      const chosen = args.slice(1).map((name) => [name, getFile(name, 'chmod')])
      return chosen.map(([name, file]) => {
        file.mode = newMode(file.mode, args[0])
        return `${name} is now ${file.mode} (${letters(file.mode)})`
      }).join('\n')
    },
    sha256sum(args) {
      if (args.length === 0) getFile('', 'sha256sum')
      return args.map((name) => `${sha256(getFile(name, 'sha256sum').content)}  ${name}`).join('\n')
    },
    ping(args) {
      const [found] = findHosts(args[0], 'ping')
      if (!found) return `PING ${args[0]}\nNo answer. 3 packets sent, 0 received.`
      return `PING ${args[0]}\n${[1, 2, 3].map((n) => `Reply from ${found[0]}: number=${n} time=${n + 1} ms`).join('\n')}\n3 packets sent, 3 received.`
    },
    nmap(args) {
      const versions = args.includes('-sV')
      const target = args.find((arg) => !arg.startsWith('-'))
      const found = findHosts(target, 'nmap')
      if (!found.length) return `Scanning ${target} ...\nNo computers answered.`
      return [`Scanning ${target} ...`, ...found.map(([address, host]) => [
        `\nReport for ${host.name} (${address})\nComputer is up.`,
        `PORT      STATE  SERVICE${versions ? '      VERSION' : ''}`,
        ...host.ports.map(([port, service, version]) =>
          `${`${port}/tcp`.padEnd(9)} open   ${versions ? service.padEnd(12) + version : service}`),
      ].join('\n')), `\nDone: ${found.length} computer${found.length === 1 ? '' : 's'} up.`].join('\n')
    },
    crack(args) {
      if (args.length !== 2) fail('crack: type a hash file and a word list. Example: crack hashes.txt words.txt')
      const accounts = lines(getFile(args[0], 'crack').content).map((line) => line.split(':'))
      const words = lines(getFile(args[1], 'crack').content)
      const byHash = new Map(words.map((word) => [sha256(word), word]))
      const cracked = accounts.filter(([, hash]) => byHash.has(hash))
      return [`Trying ${words.length} words against ${accounts.length} accounts ...`,
        ...cracked.map(([name, hash]) => `CRACKED  ${name.padEnd(8)} ${byHash.get(hash)}`),
        `Done: ${cracked.length} of ${accounts.length} passwords found.`].join('\n')
    },
    ps: () => ['  PID  USER      CPU  PROGRAM', ...programs.filter((program) => program.running).map((program) =>
      `${String(program.pid).padStart(5)}  ${program.user.padEnd(8)} ${program.cpu.padStart(4)}  ${program.name}`)].join('\n'),
    kill(args) {
      const pid = args.find((arg) => /^\d+$/.test(arg)) ?? fail('kill: type the PID number. Use ps to find it.')
      const program = programs.find((item) => item.running && item.pid === Number(pid)) ?? fail(`kill: ${pid}: No such program`)
      program.running = false
      return `Stopped ${program.name} (${pid})`
    },
    ip(args) {
      const words = args.join(' ')
      const change = words.match(/^link set (?:dev )?eth0 (up|down)$/)
      if (change) network = change[1]
      else if (!/^(link|a|addr|address)( show)?$/.test(words)) fail('ip: try "ip link" or "ip link set eth0 down"')
      return `eth0: network ${network === 'up' ? 'connected (UP)' : 'disconnected (DOWN)'}`
    },
  }

  function runOne(text, input) {
    const [name, ...args] = (text.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((word) => word.replace(/^(["'])(.*)\1$/, '$2'))
    if (!name) fail('Type a command on both sides of |')
    if (!Object.hasOwn(commands, name)) fail(`${name}: command not found. Type help to see the commands.`)
    return commands[name](args, input)
  }

  return {
    prompt: () => `${user}@${world.host ?? 'lab'}:${folder === home ? '~' : folder.replace(`${home}/`, '~/')}$`,

    // Runs one line and returns { output, error }.
    run(line) {
      try {
        const bare = line.replace(/"[^"]*"|'[^']*'/g, '')
        if (/[;<>&]/.test(bare)) fail('This lab terminal understands one command at a time, or commands joined with |')
        let input = null
        for (const step of line.match(/(?:"[^"]*"|'[^']*'|[^|"'])+|(?<=\|)$/g) ?? []) input = runOne(step.trim(), input)
        return { output: input ?? '' }
      } catch (error) {
        return { output: error.message, error: true }
      }
    },

    // Finishes the last word when only one command or file fits.
    complete(line) {
      const start = line.lastIndexOf(' ') + 1
      const word = line.slice(start)
      const slash = word.lastIndexOf('/') + 1
      const options = start === 0
        ? Object.keys(HELP).map((name) => `${name} `)
        : children(resolve(word.slice(0, slash) || '.')).map(([name, file]) => word.slice(0, slash) + name + (file ? '' : '/'))
      const fits = options.filter((option) => option.startsWith(word))
      return fits.length === 1 ? line.slice(0, start) + fits[0] : line
    },

    // What the student has done so far, as { "mode:/path": "600", "program:12": "stopped", ... }.
    state: () => Object.fromEntries([
      ...[...files].flatMap(([path, file]) => [[`mode:${path}`, file.mode], [`sha256:${path}`, sha256(file.content)]]),
      ...programs.map((program) => [`program:${program.pid}`, program.running ? 'running' : 'stopped']),
      ['network:eth0', network],
    ]),
  }
}
