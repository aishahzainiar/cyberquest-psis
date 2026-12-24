import { ALL_GAMES } from '../games'
import { SCENES } from '../scenes/list'

// The small 3D demos on the main page: one for every kind of activity. The 3D part is in demos.js.
//   things  [id, name, found]: what a visitor can click. name is always shown, found only after the click.
//           A fourth text is for screen readers, when the name says too little.
//   order   the right things, one after another. Without it, everything can be clicked in any order.
//   traps   a wrong thing can be clicked too, and shakes its head
//   tasks   what to do after 0, 1, 2... good clicks. The last one is the ending.
export const DEMOS = [
  {
    id: 'scenes', icon: '🎬', eyebrow: '3D SIMULATIONS', title: [`${SCENES.length} stories.`, 'Watch it happen!'],
    about: 'See attacks, threats and risks move in 3D. Just press Next.',
    path: '/student/scenes', action: 'Watch in 3D', more: 'Want to watch more?',
    things: [['hacker', 'Hacker'], ['laptop', 'Laptop'], ['shield', 'Shield']],
    order: ['hacker', 'laptop', 'shield'],
    tasks: [
      'A story starts. Click the hacker!',
      'A trap email reached the laptop! Click the laptop to unplug it.',
      'The hacker cannot get in now. Click the shield to protect the laptop!',
      'The laptop is safe. What a story!',
    ],
  },
  {
    id: 'quiz-games', icon: '🧩', eyebrow: 'QUIZ GAMES', title: ['Drag, match,', 'find the words!'],
    about: 'Practise every chapter in nine question styles. Easy, intermediate and hard.',
    path: '/student/quiz-games', action: 'Play the Quiz', more: 'Want to answer more?',
    things: [['virus', 'A', null, 'A: a virus'], ['trap', 'B', null, 'B: a strange email'], ['lock', 'C', null, 'C: a padlock']],
    order: ['virus', 'lock', 'trap'], traps: true,
    tasks: ['Which one is malware?', 'Correct! Which one keeps your files locked?', 'Correct! Which one is a phishing email?', 'Three correct answers. Brilliant!'],
  },
  {
    id: 'labs', icon: '🧪', eyebrow: 'CYBER LABS', title: ['Do it yourself.', 'Think like an analyst!'],
    about: 'Use a terminal, build a firewall, break codes and hunt an attacker in the logs.',
    path: '/student/labs', action: 'Open the Labs', more: 'Want to try more labs?',
    things: [['T', 'T'], ['B', 'B'], ['G', 'G'], ['F', 'F']], hideNames: true,
    tasks: [
      'Break the code! Click a letter.',
      'Every letter moves one step back. Click more!',
      'Half of the secret word is open.',
      'Only one more letter!',
      'You broke the code: SAFE',
    ],
  },
  {
    id: 'game', icon: '🎮', eyebrow: 'CYBER GAMES', title: [`${ALL_GAMES.length} worlds.`, 'Play and protect!'],
    about: 'Catch phishing, tame malware, guard a gate, crack a safe and more.',
    path: '/student/games', action: 'Play Now', more: 'Want to play more?',
    things: ['1', '2', '3', '4'].map((id) => [id, `Virus ${id}`]), hideNames: true,
    tasks: ['Viruses attack the server! Click them.', 'Got one! Catch the others.', 'Two more to go!', 'The last one. Quick!', 'All clear. You saved the server!'],
  },
  {
    id: 'simulator', icon: '🖥️', eyebrow: 'TOOL SIMULATOR', title: ['Real tools.', 'Safe practice!'],
    about: 'Work with Nmap, Wireshark, Autopsy and FTK Imager, with pretend data.',
    path: '/student/simulators', action: 'Open the Simulator', more: 'Want to do more?',
    things: [['router', 'Router', '1 open port'], ['server', 'Main server', '3 open ports'], ['camera', 'Camera', '⚠️ Weak password']],
    tasks: ['Scan the network! Click a device.', 'Open ports are like open doors. Scan another one.', 'One device is left.', 'You found the weak device. Good work!'],
  },
]
