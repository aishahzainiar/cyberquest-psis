// The weekly boss of a class: supabase/class_boss.sql. A new boss comes every Monday, in this order.
// item: what it carries. weak: how people defeat it in real life. code: the subtopic about it.
export const BOSSES = [
  { name: 'Ransom King', picture: '😈', item: '🔒', color: '#ff5d7d', about: 'He locks every file and asks for money.', says: 'All your files are mine. Pay me!', weak: 'Backups. If you have a copy of your files, you never need to pay.', code: '3.3' },
  { name: 'Phish Kraken', picture: '🐙', item: '🎣', color: '#ff8a5c', about: 'It throws fake emails with eight arms at the same time.', says: 'You won a prize! Just click my link...', weak: 'Careful eyes. Check the sender and the link before you click.', code: '2.2' },
  { name: 'Flood Dragon', picture: '🐉', item: '🌊', color: '#41c7ff', about: 'It drowns websites in fake traffic until they stop.', says: 'Nobody will open your website today!', weak: 'Firewalls and traffic filters. They stop the flood before it reaches the server.', code: '2.1' },
  { name: 'Password Shark', picture: '🦈', item: '🔑', color: '#5b9dff', about: 'It smells weak passwords from far away.', says: '123456? Delicious!', weak: 'Long, different passwords and a second login step.', code: '4.1' },
  { name: 'Trojan Titan', picture: '🐴', item: '🎁', color: '#ffc14d', about: 'It looks like a gift, but malware hides inside.', says: 'A free game for you. Please let me in!', weak: 'Safe downloads. Install apps only from official sources.', code: '3.3' },
  { name: 'The Insider', picture: '🦹', item: '🚪', color: '#c07bff', about: 'He already has a key, and he works inside the building.', says: 'I do not break in. I just walk in.', weak: 'Least privilege. Give each person only the access they need.', code: '4.3' },
  { name: 'Rootkit Phantom', picture: '👻', item: '🎭', color: '#9fa8ff', about: 'It hides malware so deep that nobody can see it.', says: 'Everything is normal. Nothing to see here...', weak: 'Updates and full scans. They bring light into the dark corners.', code: '3.3' },
  { name: 'Patch Eater', picture: '🐛', item: '💾', color: '#8be04e', about: 'It looks for old software and eats a hole in it.', says: 'Update later? Yes, please!', weak: 'Patches. Update your system and apps as soon as you can.', code: '3.5' },
  { name: 'Spy Eye', picture: '👁️', item: '⌨️', color: '#4be3d0', about: 'It watches every key that you press.', says: 'I saw that. And that. And that too.', weak: 'Encryption and anti-spyware. Secrets stay secret, even when somebody looks.', code: '4.1' },
  { name: 'Botnet Commander', picture: '👾', item: '🤖', color: '#d86bff', about: 'It controls thousands of computers, and their owners do not know.', says: 'My zombie army, attack!', weak: 'Clean devices. Antivirus and updates take its soldiers away.', code: '3.3' },
  { name: 'Virus Queen', picture: '🦠', item: '👑', color: '#7be06a', about: 'She sits in one file and waits until you open it.', says: 'Open the file, my dear...', weak: 'Antivirus. Scan files and USB drives before you open them.', code: '3.3' },
  { name: 'Law Breaker', picture: '🕵️', item: '📜', color: '#ff6fae', about: 'He steals ideas and personal data, and laughs at the rules.', says: 'Rules? What rules?', weak: 'Cyber laws and trained people. Report every crime that you see.', code: '5.3' },
]

const WEEK = 7 * 24 * 3600 * 1000
const FIRST = Date.UTC(2026, 11, 21) // the Monday of the first boss

// week: a Monday, such as "2026-12-21"
export const bossOf = (week) => {
  const number = Math.round((Date.parse(`${week}T00:00:00Z`) - FIRST) / WEEK)
  return BOSSES[((number % BOSSES.length) + BOSSES.length) % BOSSES.length]
}
