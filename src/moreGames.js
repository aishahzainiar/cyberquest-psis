// Four more games for every chapter. board is the way to play (see gamePlay.js), and look is what the 3D picture shows.
// The boss battles are fought by the hero of the chapter. Their levels are in the database, like those of games.js.

const battle = (hero, boss) => ({
  board: 'battle', levels: 8, look: { hero, boss }, next: 'Next Round →',
  steps: [
    ['Read the attack.', 'The boss tells you what is happening.'],
    ['Choose your power.', 'Only one answer is right.'],
    ['Hit the boss!', 'A wrong answer lets the boss attack, and you lose a star.'],
  ],
})
const bridge = (hero, light) => ({
  board: 'bridge', levels: 5, look: { hero, light }, next: 'Next Bridge →',
  steps: [
    ['Read the question.', 'There are two glass plates in front of you.'],
    ['Jump on the right one.', 'A wrong plate is weak, but it breaks only at the end.'],
    ['Cross the bridge.', 'Tap an answer to change it before you cross.'],
  ],
})
const claw = (light) => ({
  board: 'claw', levels: 5, look: { light }, next: 'Next Machine →',
  steps: [
    ['Read the mission.', 'It tells you what to take out of the machine.'],
    ['Tap a thing.', 'The claw brings it to you. Tap it again to put it back.'],
    ['Check your prizes.', 'Take all the right ones, and leave the others.'],
  ],
})
const run = (hero, city) => ({
  board: 'hats', levels: 5, look: { hero, city }, next: 'Next Run →',
  steps: [
    ['Read the sign.', 'Your hero waits at the gate until you choose.'],
    ['Choose a lane.', 'Tap a button, or tap the gate.'],
    ['Check your run.', 'Tap an answer to run through that gate again.'],
  ],
})
const factory = {
  board: 'robot', levels: 5, next: 'Next Shift →',
  steps: [
    ['Read the case.', 'It arrives on the belt.'],
    ['Choose a box.', 'The robot arm throws the case into the box that you choose.'],
    ['Check your work.', 'Tap an answer to sort that case again.'],
  ],
}
const shields = (night) => ({
  board: 'crystal', levels: 5, look: { night }, next: 'Next Place →',
  steps: [
    ['Tap a place.', 'Read what could happen there.'],
    ['Choose a protection.', 'Each one fits one place only.'],
    ['Switch on the shields.', 'All the places must have the right one.'],
  ],
})
const tower = {
  board: 'skybase', levels: 5, next: 'Next Tower →',
  steps: [
    ['Read the mission.', 'It tells you what to put in order.'],
    ['Drop the blocks.', 'The first step goes to the bottom.'],
    ['Test the building.', 'A wrong order makes it shake.'],
  ],
}

export const MORE_GAMES = [
  // Chapter 1
  {
    id: 'shadowboss', subtopic: '1.1', path: 'shadow-boss', title: 'Shadow Boss', picture: '👻', color: 'purple', is3d: true, ...battle(1, 'shadow'),
    tagline: 'Lumi against the Shadow! Hit the boss with what you know about cybersecurity.',
    heading: 'Bring back the light!', endHeading: 'The Shadow is gone!',
    lesson: 'Know the basics: what to protect, who protects it, and who wants to attack it.',
  },
  {
    id: 'starbridge', subtopic: '1.1', path: 'star-bridge', title: 'Star Bridge', picture: '🌉', color: 'cyan', is3d: true, ...bridge(1, 0xffd166),
    tagline: 'Two glass plates, one truth. Jump over the bridge with Lumi.',
    heading: 'Do not look down!', endHeading: 'You crossed the Star Bridge!',
    lesson: 'Small words make a big difference: a threat is not a weakness, and privacy is not security.',
  },
  {
    id: 'dangerclaw', subtopic: '1.2', path: 'danger-claw', title: 'Danger Claw', picture: '🧸', color: 'pink', is3d: true, ...claw(0xf0479b),
    tagline: 'A claw machine full of threats. Take out only what the mission asks for!',
    heading: 'Grab every danger!', endHeading: 'The machine is empty!',
    lesson: 'Threats can come from people, from nature, from accidents and from programs.',
  },
  {
    id: 'stormshield', subtopic: '1.2', path: 'storm-shield', title: 'Storm Shield', picture: '⛈️', color: 'yellow', is3d: true, ...shields(0x16314f),
    tagline: 'A storm of dangers is coming. Give every place the right shield.',
    heading: 'The storm is coming!', endHeading: 'Everybody is safe!',
    lesson: 'You cannot stop a storm, but you can be ready for it.',
  },
  // Chapter 2
  {
    id: 'virusboss', subtopic: '2.1', path: 'virus-boss', title: 'Virus Boss', picture: '👾', color: 'mint', is3d: true, ...battle(2, 'virus'),
    tagline: 'Zero hunts the biggest virus of all. Name its attacks to beat it!',
    heading: 'Beat the giant virus!', endHeading: 'The virus is destroyed!',
    lesson: 'When you can name an attack, you know how to stop it.',
  },
  {
    id: 'malwareclaw', subtopic: '2.1', path: 'malware-claw', title: 'Malware Claw', picture: '🕹️', color: 'purple', is3d: true, ...claw(0x7c5cff),
    tagline: 'Attacks and signs of attacks are mixed up in the machine. Pick the right ones!',
    heading: 'Clean the machine!', endHeading: 'All the malware is out!',
    lesson: 'Look at what an attack does: does it copy itself, hide, flood, or listen?',
  },
  {
    id: 'trustbridge', subtopic: '2.2', path: 'trust-bridge', title: 'Trust Bridge', picture: '🤝', color: 'cyan', is3d: true, ...bridge(2, 0xf0479b),
    tagline: 'Trust or trick? One wrong jump helps the scammer. Cross with Zero.',
    heading: 'Who can you trust?', endHeading: 'No trick can stop you!',
    lesson: 'Check in another way before you trust a message, a call or a visitor.',
  },
  {
    id: 'chainbreaker', subtopic: '2.3', path: 'chain-breaker', title: 'Chain Breaker', picture: '⛓️', color: 'yellow', is3d: true, ...factory,
    tagline: 'Which stage of the Kill Chain is it? Sort the evidence and break the chain.',
    heading: 'Break the chain!', endHeading: 'The chain is broken!',
    lesson: 'Stop one stage, and the attacker has to start again.',
  },
  // Chapter 3
  {
    id: 'supportsprint', subtopic: '3.1', path: 'support-sprint', title: 'Support Sprint', picture: '🏃', color: 'cyan', is3d: true, ...run('worker', 0x0f5a6e),
    tagline: 'The phone is ringing! Run every problem to the right support level.',
    heading: 'Who can help?', endHeading: 'Every ticket is closed!',
    lesson: 'Easy problems stay at Level 1. The hard ones go up, one level at a time.',
  },
  {
    id: 'botboss', subtopic: '3.2', path: 'botnet-boss', title: 'Botnet Boss', picture: '🦾', color: 'pink', is3d: true, ...battle(3, 'robot'),
    tagline: 'Volt fights the king of the bots. Choose the right defence every time.',
    heading: 'Shields up!', endHeading: 'The botnet is offline!',
    lesson: 'One wall is not enough. Use many layers of defence.',
  },
  {
    id: 'rescueclaw', subtopic: '3.3', path: 'rescue-claw', title: 'Rescue Claw', picture: '🚑', color: 'mint', is3d: true, ...claw(0x45e6a8),
    tagline: 'A computer is sick. Take the right medicine out of the machine.',
    heading: 'Save the computer!', endHeading: 'All computers are healthy!',
    lesson: 'Update, scan, back up, and take an infected computer off the network.',
  },
  {
    id: 'patchbridge', subtopic: '3.5', path: 'patch-bridge', title: 'Patch Bridge', picture: '🩹', color: 'purple', is3d: true, ...bridge(3, 0x45e6a8),
    tagline: 'Every plate is a decision about an app. Choose the safe one with Volt.',
    heading: 'Make the apps stronger!', endHeading: 'Your apps are strong!',
    lesson: 'Remove what you do not need, change the defaults, and update the rest.',
  },
  // Chapter 4
  {
    id: 'thiefboss', subtopic: '4.1', path: 'key-thief', title: 'Key Thief', picture: '🗝️', color: 'yellow', is3d: true, ...battle(4, 'thief'),
    tagline: 'A thief stole all the keys. Rune knows the rules that will win them back!',
    heading: 'Win back the keys!', endHeading: 'The keys are home!',
    lesson: 'A good policy, strong passwords and encryption keep a thief outside.',
  },
  {
    id: 'secretisland', subtopic: '4.1', path: 'secret-island', title: 'Secret Island', picture: '🏝️', color: 'mint', is3d: true, ...shields(0x0f4a4a),
    tagline: 'Every house hides a secret. Choose the right way to protect it.',
    heading: 'Keep every secret!', endHeading: 'All the secrets are safe!',
    lesson: 'Encryption hides, a hash shows changes, and a signature shows who sent it.',
  },
  {
    id: 'ruletower', subtopic: '4.2', path: 'rule-tower', title: 'Rule Tower', picture: '🗼', color: 'pink', is3d: true, ...tower,
    tagline: 'A procedure is a tower of steps. One step in the wrong place, and it falls!',
    heading: 'Follow the procedure!', endHeading: 'The tower stands!',
    lesson: 'A procedure works only when everybody does the same steps in the same order.',
  },
  {
    id: 'accessclaw', subtopic: '4.3', path: 'access-claw', title: 'Access Claw', picture: '🎟️', color: 'purple', is3d: true, ...claw(0xffd166),
    tagline: 'What does this person really need for the job? Take that, and nothing more.',
    heading: 'Not one key too many!', endHeading: 'Everybody has the right access!',
    lesson: 'Least privilege: only what the job needs, and only as long as it is needed.',
  },
  // Chapter 5
  {
    id: 'dragonboss', subtopic: '5.1', path: 'risk-dragon', title: 'Risk Dragon', picture: '🐉', color: 'pink', is3d: true, ...battle(5, 'dragon'),
    tagline: 'The Risk Dragon eats everybody who has no plan. Orbit has one!',
    heading: 'Fight with a plan!', endHeading: 'The dragon is asleep!',
    lesson: 'Find the risk, measure it, treat it, and look at it again.',
  },
  {
    id: 'riskfactory', subtopic: '5.1', path: 'risk-factory', title: 'Risk Factory', picture: '🏭', color: 'cyan', is3d: true, ...factory,
    tagline: 'Avoid, reduce, transfer or accept? Send every risk to the right box.',
    heading: 'What do we do with it?', endHeading: 'Every risk has an answer!',
    lesson: 'You cannot remove every risk, but every risk needs a decision.',
  },
  {
    id: 'pillarrun', subtopic: '5.2', path: 'pillar-run', title: 'Pillar Run', picture: '🏛️', color: 'mint', is3d: true, ...run('analyst', 0x5b2167),
    tagline: 'Five pillars hold up information assurance. Run through the right one!',
    heading: 'Run for the pillars!', endHeading: 'The pillars stand strong!',
    lesson: 'Availability, integrity, authentication, confidentiality and non-repudiation work together.',
  },
  {
    id: 'lawbridge', subtopic: '5.3', path: 'law-bridge', title: 'Law Bridge', picture: '👩‍⚖️', color: 'yellow', is3d: true, ...bridge(5, 0x67e8f9),
    tagline: 'Allowed or not allowed? Walk on the right side of the law with Orbit.',
    heading: 'Stay on the right side!', endHeading: 'The law is on your side!',
    lesson: 'Malaysia has laws for computer crime, personal data, copyright and online content.',
  },
]
