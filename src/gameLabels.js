// The fixed choices of some Cyber Games. Levels in the database use their ids.
export const ANSWERS = [
  { id: 'support', name: 'Support', picture: '💚' },
  { id: 'celebrate', name: 'Celebrate', picture: '🎉' },
  { id: 'stop', name: 'Stop the spread', picture: '✋' },
  { id: 'block', name: 'Block & report', picture: '🚫' },
]

export const ROLES = [
  { id: 'attacker', name: 'Hacker', picture: '🦹' },
  { id: 'victim', name: 'Victim', picture: '😟' },
  { id: 'defender', name: 'Defender', picture: '🛡️' },
  { id: 'insider', name: 'Insider threat', picture: '🎭' },
  { id: 'ethical', name: 'Ethical hacker', picture: '🎩' },
]

export const CREATURES = {
  virus: ['Virus', '🦠'], worm: ['Worm', '🐛'], trojan: ['Trojan', '🐴'], ransomware: ['Ransomware', '🔒'],
  spyware: ['Spyware', '👀'], adware: ['Adware', '📢'], keylogger: ['Keylogger', '⌨️'],
  rootkit: ['Rootkit', '🥷'], bomb: ['Logic bomb', '💣'],
}

export const TEMPLES = [
  ['c', 'Confidentiality', 'Only the right people can see it', '🔒'],
  ['i', 'Integrity', 'Nobody changed it', '⚖️'],
  ['a', 'Availability', 'It works when you need it', '⚡'],
]

export const PERMISSIONS = [
  ['camera', 'Camera', '📷'], ['microphone', 'Microphone', '🎤'], ['location', 'Location', '📍'],
  ['contacts', 'Contacts', '📇'], ['photos', 'Photos and files', '🖼️'], ['notifications', 'Notifications', '🔔'],
]
