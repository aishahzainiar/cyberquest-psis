// How each topic looks on its card, and the hero who guides students through it.
// Hero pictures are emoji, shown as 3D images from src/assets/notes.
export const topicCards = [
  {
    number: 1, title: 'Introduction to Cybersecurity', icon: '🛡️', color: 'purple',
    about: 'Every hero starts here. Learn what cybersecurity protects, and who the dangers are.',
    hero: { name: 'Lumi', role: 'The Guide', picture: '🦸‍♀️', cheer: 'You know the basics now. Every hero starts here!', power: 'Star Light', quest: 'Light Quiz', lines: ['Hi, I am Lumi! I light the way.', 'Think before you click!', 'Star Light! Now you see the dangers.'] },
  },
  {
    number: 2, title: 'Methods of Security Attacks', icon: '🎯', color: 'pink',
    about: 'Think like an attacker. See how attacks work and how people get tricked.',
    hero: { name: 'Zero', role: 'The Threat Hunter', picture: '🥷', cheer: 'Nice work. No attacker can fool you now!', power: 'Shadow Stars', quest: 'Threat Hunt', lines: ['I am Zero. I find attackers.', 'A message makes you hurry? Stop!', 'Shadow Stars! No trick can hide.'] },
  },
  {
    number: 3, title: 'Countermeasure in Cybersecurity', icon: '🔐', color: 'cyan',
    about: 'Build your shield. Protect networks, devices and apps, and try real security tools.',
    hero: { name: 'Volt', role: 'The Defender', picture: '🦸‍♂️', cheer: 'Shields up! Your defences are strong.', power: 'Power Shield', quest: 'Shield Test', lines: ['Volt here! I build shields.', 'Update your devices today!', 'Power Shield! Nothing gets in.'] },
  },
  {
    number: 4, title: 'Information Security Governance Principles', icon: '📋', color: 'mint',
    about: 'Rules are a superpower too. Learn how policies decide who can see and do what.',
    hero: { name: 'Rune', role: 'The Rule Keeper', picture: '🧙', cheer: 'Wise work! You keep the rules and the secrets safe.', power: 'Rule Magic', quest: 'Rule Riddle', lines: ['I am Rune. Good rules are magic.', 'Never share your password!', 'Rule Magic! Secrets are safe.'] },
  },
  {
    number: 5, title: 'Information Assurance Management', icon: '🌐', color: 'yellow',
    about: 'Heroes plan ahead. Find risks early, follow the law and keep every system ready.',
    hero: { name: 'Orbit', role: 'The Risk Explorer', picture: '🧑‍🚀', cheer: 'Great planning! You are ready for any risk.', power: 'Zero Gravity', quest: 'Risk Radar', lines: ['Orbit here! I look for risks.', 'Always have a backup plan!', 'Zero Gravity! I see it all.'] },
  },
]

// The Test Zone looks like a chapter, but it is not one. BYTE takes care of it.
export const TEST_ZONE = 0
export const testCard = {
  number: TEST_ZONE, title: 'Test Zone', icon: '🏆', color: 'red',
  about: 'Prove what you know! Take the Pre-Test, a test for every chapter, the test for all chapters and the Post-Test.',
  hero: { name: 'BYTE', role: 'The Test Master', picture: '🤖', cheer: 'Beep beep! My sensors say: true Cyber Hero!', power: 'Trophy Beam', quest: 'Byte Check', lines: ['Beep! I am BYTE. Ready for a test?', 'Read every question twice!', 'Trophy Beam! Go and win it.'] },
}

export const topicCard = (number) => [testCard, ...topicCards].find((card) => card.number === number)
