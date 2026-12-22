// How each topic looks on its card, and the hero who guides students through it.
// Hero pictures are emoji, shown as 3D images from src/assets/notes.
export const topicCards = [
  {
    number: 1, title: 'Introduction to Cybersecurity', icon: '🛡️', color: 'purple',
    hero: { name: 'Lumi', role: 'The Guide', picture: '🦸‍♀️', power: 'Lights up the basics so that nobody gets lost.', cheer: 'You know the basics now. Every hero starts here!' },
  },
  {
    number: 2, title: 'Methods of Security Attacks', icon: '🎯', color: 'pink',
    hero: { name: 'Zero', role: 'The Threat Hunter', picture: '🥷', power: 'Spots every trick before it strikes.', cheer: 'Nice work. No attacker can fool you now!' },
  },
  {
    number: 3, title: 'Countermeasure in Cybersecurity', icon: '🔐', color: 'cyan',
    hero: { name: 'Volt', role: 'The Defender', picture: '🦸‍♂️', power: 'Builds shields that keep networks safe.', cheer: 'Shields up! Your defences are strong.' },
  },
  {
    number: 4, title: 'Information Security Governance', icon: '📋', color: 'mint',
    hero: { name: 'Rune', role: 'The Rule Keeper', picture: '🧙', power: 'Turns wise rules into powerful protection.', cheer: 'Wise work! You keep the rules and the secrets safe.' },
  },
  {
    number: 5, title: 'Information Assurance Management', icon: '🌐', color: 'yellow',
    hero: { name: 'Orbit', role: 'The Risk Explorer', picture: '🧑‍🚀', power: 'Finds risks from far away and plans ahead.', cheer: 'Great planning! You are ready for any risk.' },
  },
]

export const topicCard = (number) => topicCards.find((card) => card.number === number)
