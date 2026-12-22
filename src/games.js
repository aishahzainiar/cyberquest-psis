import { bySubtopic } from './syllabus'

// The Cyber Games on the hub page, with the subtopic of the syllabus that they practise. Levels and answers are in the database.
// See supabase/summit_game.sql and supabase/cyber_games.sql.
export const SUMMIT = {
  id: 'summit', subtopic: '4.1', path: 'signal-summit', title: 'Signal Summit', picture: '🏔️', color: 'purple', levels: 8,
  tagline: 'Think before you share. Send every message to the right people!',
  heading: 'Help BYTE reach the top!',
  steps: [
    ['Read the message.', 'Decide who should receive it.'],
    ['Turn the mirrors.', 'Bounce the light to that person.'],
    ['Send it.', 'A wrong choice costs a star. Watch out for the hacker!'],
  ],
  endHeading: 'You reached the summit!',
  lesson: 'Before you share, ask yourself who really needs to see it.',
}

export const GAMES = [
  {
    id: 'phish', subtopic: '2.2', path: 'phish-lagoon', title: 'Phish Lagoon', picture: '🎣', color: 'cyan', levels: 10,
    tagline: 'Ten messages, many hooks. Can you find every red flag?',
    heading: 'Do not take the bait!',
    steps: [
      ['Read the clue.', 'It tells you what is true.'],
      ['Tap every red flag.', 'Mark each part of the message that looks like phishing.'],
      ['Decide.', 'Report the red flags, or say that the message is safe. Some messages are real!'],
    ],
    endHeading: 'You cleaned the lagoon!',
    lesson: 'Check the address, the link and the request before you click.',
    next: 'Next Message →',
  },
  {
    id: 'tower', subtopic: '4.1', path: 'password-tower', title: 'Password Tower', picture: '🏰', color: 'yellow', levels: 8,
    tagline: 'Build a password so strong that no hacker can climb it.',
    heading: 'Protect the treasure!',
    steps: [
      ['Meet the owner.', 'A hacker can find these facts too.'],
      ['Pick four strong blocks.', 'Avoid personal facts, common passwords and keyboard patterns.'],
      ['Test the tower.', 'Every weak block helps the hacker to climb.'],
    ],
    endHeading: 'The treasure is safe!',
    lesson: 'Long passwords made of unrelated words are strong. Use a different one for each account.',
    next: 'Next Tower →',
  },
  {
    id: 'kind', subtopic: '5.3', path: 'kind-village', title: 'Kind Village', picture: '🏡', color: 'pink', levels: 8,
    tagline: 'Spread kindness, stop rumours and block the bullies.',
    heading: 'Bring the lights back!',
    steps: [
      ['Read the three messages.', 'Bullies have made the village dark.'],
      ['Choose how to answer each one.', 'Support, celebrate, stop the spread or block.'],
      ['Send your answers.', 'The right ones light up the houses.'],
    ],
    endHeading: 'The village shines again!',
    lesson: 'Be kind, do not forward hurtful posts, and tell an adult that you trust about bullying.',
    next: 'Next Street →',
  },
  {
    id: 'river', subtopic: '5.3', path: 'fact-river', title: 'Fact River', picture: '🌊', color: 'mint', levels: 8,
    tagline: 'Only the truth will carry you across the river.',
    heading: 'Cross the river of fakes!',
    steps: [
      ['Read the question.', 'The river is full of fake news and tricks.'],
      ['Choose a stone.', 'Only one of them is solid.'],
      ['Jump!', 'A false stone sinks, and you lose a star.'],
    ],
    endHeading: 'You crossed the river!',
    lesson: 'Slow down, check the source and compare before you believe or share.',
    next: 'Keep Going →',
  },
  {
    id: 'roles', subtopic: '1.1', path: 'role-detective', title: 'Role Detective', picture: '🕵️', color: 'purple', levels: 8,
    tagline: 'Hacker, victim or defender? Solve every cyber case.',
    heading: 'Who is who?',
    steps: [
      ['Open the case.', 'Read what the three people say.'],
      ['Give each person a role.', 'Look at what they did, and if they had permission.'],
      ['Close the case.', 'You need all three roles to solve it.'],
    ],
    endHeading: 'All cases solved!',
    lesson: 'The same skill can attack or protect. Permission makes the difference.',
    next: 'Next Case →',
  },
  {
    id: 'zoo', subtopic: '2.1', path: 'malware-zoo', title: 'Malware Zoo', picture: '🦠', color: 'mint', levels: 6,
    tagline: 'A creature has escaped! Read its clues and find the right cage.',
    heading: 'Catch the escaped malware!',
    steps: [
      ['Read the three clues.', 'They tell you how the creature behaves.'],
      ['Choose a cage.', 'Every kind of malware has its own cage.'],
      ['Lock it!', 'A wrong cage costs a star.'],
    ],
    endHeading: 'Every cage is closed!',
    lesson: 'When you know how malware behaves, you know how to stop it.',
    next: 'Next Creature →',
  },
  {
    id: 'train', subtopic: '2.3', path: 'kill-chain-express', title: 'Kill Chain Express', picture: '🚂', color: 'pink', levels: 6,
    tagline: 'Put the wagons in the right order before the train leaves.',
    heading: 'All aboard!',
    steps: [
      ['Read the route.', 'Each train tells how something happens, step by step.'],
      ['Tap the wagons in order.', 'The first step goes right behind the engine.'],
      ['Send the train.', 'It leaves only when every wagon is in its place.'],
    ],
    endHeading: 'The last train arrived!',
    lesson: 'Attacks and defences both happen in steps. Know the steps, and you can act early.',
    next: 'Next Train →',
  },
  {
    id: 'temple', subtopic: '1.1', path: 'triad-temple', title: 'Triad Temple', picture: '⚖️', color: 'purple', levels: 6,
    tagline: 'Confidentiality, integrity or availability? Sort every card.',
    heading: 'Protect the three temples!',
    steps: [
      ['Read the card.', 'Something went wrong, or somebody added a control.'],
      ['Choose a temple.', 'Which goal of the CIA Triad is it about?'],
      ['Check your temples.', 'Tap a card to move it to another temple.'],
    ],
    endHeading: 'The temples are in balance!',
    lesson: 'Ask three questions: was it read, was it changed, was it stopped?',
    next: 'Next Cards →',
  },
  {
    id: 'cable', subtopic: '1.1', path: 'cable-connect', title: 'Cable Connect', picture: '🔌', color: 'cyan', levels: 6,
    tagline: 'Plug every term into its meaning and bring the power back.',
    heading: 'The power is out!',
    steps: [
      ['Choose a cable on the left.', 'Each one is a cybersecurity term.'],
      ['Plug it in on the right.', 'Find the meaning that fits.'],
      ['Switch on the power.', 'All four cables must be right.'],
    ],
    endHeading: 'The lights are on again!',
    lesson: 'Clear words help a team to act quickly.',
    next: 'Next Cables →',
  },
  {
    id: 'office', subtopic: '3.4', path: 'office-hunt', title: 'Office Hunt', picture: '🔎', color: 'yellow', levels: 6,
    tagline: 'Walk through the rooms and find every hidden danger.',
    heading: 'What is wrong in this room?',
    steps: [
      ['Look at the room.', 'Most things are fine, but some are dangerous.'],
      ['Tap every danger.', 'Imagine what a stranger could do here.'],
      ['Finish the inspection.', 'Find all of them, and do not mark safe things.'],
    ],
    endHeading: 'The building is safe!',
    lesson: 'Lock it, shred it, or take it with you.',
    next: 'Next Room →',
  },
  {
    id: 'patrol', subtopic: '3.2', path: 'packet-patrol', title: 'Packet Patrol', picture: '👮', color: 'cyan', levels: 6,
    tagline: 'You are the firewall. Let the good packets in and stop the bad ones.',
    heading: 'Guard the gate!',
    steps: [
      ['Read the rules.', 'They are different at every gate.'],
      ['Allow or block each packet.', 'Read every number carefully.'],
      ['Open the gate.', 'One wrong packet is enough for an attacker.'],
    ],
    endHeading: 'The network is quiet!',
    lesson: 'A firewall does exactly what its rules say. Write them with care.',
    next: 'Next Gate →',
  },
  {
    id: 'wheel', subtopic: '4.1', path: 'cipher-safe', title: 'Cipher Safe', picture: '🔐', color: 'mint', levels: 6,
    tagline: 'Turn the wheel until the secret message makes sense.',
    heading: 'Can you open the safe?',
    steps: [
      ['Read the clue.', 'It tells you what the message is about.'],
      ['Turn the wheel.', 'Stop when you can read real words.'],
      ['Open the safe.', 'Be sure before you pull the door!'],
    ],
    endHeading: 'You opened every safe!',
    lesson: 'A cipher with 25 keys is a toy. Real encryption uses far longer keys.',
    next: 'Next Safe →',
  },
  {
    id: 'chat', subtopic: '2.2', path: 'scam-chat', title: 'Scam Chat', picture: '💬', color: 'pink', levels: 6,
    tagline: 'Somebody is writing to you. Can you stay one step ahead?',
    heading: 'Who is really writing?',
    steps: [
      ['Read the message.', 'Is it a friend, or a scammer?'],
      ['Choose the safest reply.', 'Three replies in every chat.'],
      ['Send the report.', 'You can start the chat again before you send it.'],
    ],
    endHeading: 'No scammer got through!',
    lesson: 'Pressure, secrets and money are warning signs. Stop, and check in another way.',
    next: 'Next Chat →',
  },
  {
    id: 'gate', subtopic: '4.3', path: 'app-gatekeeper', title: 'App Gatekeeper', picture: '📱', color: 'purple', levels: 6,
    tagline: 'Apps want everything. Give them only what they need.',
    heading: 'Too many questions!',
    steps: [
      ['Read what the app does.', 'Look at the details, not only the name.'],
      ['Use the switches.', 'Give only the permissions that the app needs.'],
      ['Install it.', 'One permission too many costs a star.'],
    ],
    endHeading: 'Your phone is under control!',
    lesson: 'Give an app only what it needs, and check your settings again later.',
    next: 'Next App →',
  },
  {
    id: 'shop', subtopic: '5.1', path: 'shield-shop', title: 'Shield Shop', picture: '🛒', color: 'yellow', levels: 6,
    tagline: 'Few coins, many threats. Buy the right protection.',
    heading: 'Spend your coins wisely!',
    steps: [
      ['Read the threats.', 'You need an answer to every one of them.'],
      ['Choose your shields.', 'Expensive is not always better.'],
      ['Pay.', 'All threats must be covered, and you cannot pay more than you have.'],
    ],
    endHeading: 'Every place is protected!',
    lesson: 'Good security matches the control to the risk, and the cost to the budget.',
    next: 'Next Customer →',
  },
]

// In the order of the syllabus.
export const ALL_GAMES = [...GAMES, SUMMIT].sort(bySubtopic)
