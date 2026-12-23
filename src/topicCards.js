// How each topic looks on its card, and the hero who guides students through it.
// Hero pictures are emoji, shown as 3D images from src/assets/notes.
export const topicCards = [
  {
    number: 1, title: 'Introduction to Cybersecurity', icon: '🛡️', color: 'purple',
    about: 'Every hero starts here. Learn what cybersecurity protects, and who the dangers are.',
    hero: { name: 'Lumi', role: 'The Guide', picture: '🦸‍♀️', cheer: 'You know the basics now. Every hero starts here!' },
  },
  {
    number: 2, title: 'Methods of Security Attacks', icon: '🎯', color: 'pink',
    about: 'Think like an attacker. See how attacks work and how people get tricked.',
    hero: { name: 'Zero', role: 'The Threat Hunter', picture: '🥷', cheer: 'Nice work. No attacker can fool you now!' },
  },
  {
    number: 3, title: 'Countermeasure in Cybersecurity', icon: '🔐', color: 'cyan',
    about: 'Build your shield. Protect networks, devices and apps, and try real security tools.',
    hero: { name: 'Volt', role: 'The Defender', picture: '🦸‍♂️', cheer: 'Shields up! Your defences are strong.' },
  },
  {
    number: 4, title: 'Information Security Governance Principles', icon: '📋', color: 'mint',
    about: 'Rules are a superpower too. Learn how policies decide who can see and do what.',
    hero: { name: 'Rune', role: 'The Rule Keeper', picture: '🧙', cheer: 'Wise work! You keep the rules and the secrets safe.' },
  },
  {
    number: 5, title: 'Information Assurance Management', icon: '🌐', color: 'yellow',
    about: 'Heroes plan ahead. Find risks early, follow the law and keep every system ready.',
    hero: { name: 'Orbit', role: 'The Risk Explorer', picture: '🧑‍🚀', cheer: 'Great planning! You are ready for any risk.' },
  },
]

export const topicCard = (number) => topicCards.find((card) => card.number === number)
