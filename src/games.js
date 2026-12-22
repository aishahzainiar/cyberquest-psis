// The Cyber Games on the hub page. Levels and answers are in the database.
// See supabase/summit_game.sql and supabase/cyber_games.sql.
export const SUMMIT = {
  id: 'summit', path: 'signal-summit', title: 'Signal Summit', picture: '🏔️', color: 'purple', levels: 8,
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
    id: 'phish', path: 'phish-lagoon', title: 'Phish Lagoon', picture: '🎣', color: 'cyan', levels: 10,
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
    id: 'tower', path: 'password-tower', title: 'Password Tower', picture: '🏰', color: 'yellow', levels: 8,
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
    id: 'kind', path: 'kind-village', title: 'Kind Village', picture: '🏡', color: 'pink', levels: 8,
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
    id: 'river', path: 'fact-river', title: 'Fact River', picture: '🌊', color: 'mint', levels: 8,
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
    id: 'roles', path: 'role-detective', title: 'Role Detective', picture: '🕵️', color: 'purple', levels: 8,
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
]

export const ALL_GAMES = [...GAMES, SUMMIT]
