// The people and messages of the Signal Summit game.
export const PEOPLE = {
  me: { name: 'Only Me', picture: '🔒' },
  friends: { name: 'Friends', picture: '🧑‍🤝‍🧑' },
  family: { name: 'Family', picture: '👪' },
  lecturer: { name: 'Lecturer', picture: '👩‍🏫' },
  class: { name: 'My Class', picture: '🏫' },
  it: { name: 'IT Team', picture: '🧑‍💻' },
  bank: { name: 'Bank', picture: '🏦' },
  doctor: { name: 'Doctor', picture: '🧑‍⚕️' },
  everyone: { name: 'Everyone', picture: '🌍' },
  hacker: { name: 'Hacker', picture: '🦹' },
}

export const HACKER_ADVICE = 'The hacker caught your message! Check where the light goes before you send.'

// why: shown after the right choice. careful: a hint after a wrong one.
export const MESSAGES = [
  {
    picture: '📣', text: 'A poster about the campus open day.',
    options: ['everyone', 'me', 'lecturer'], answer: 'everyone',
    why: 'This is public information. It is made to be shared with everybody.',
    careful: 'The campus wants as many visitors as possible. Is anything here a secret?',
  },
  {
    picture: '📲', text: 'A one-time code (OTP) that just arrived on your phone.',
    options: ['me', 'friends', 'bank'], answer: 'me',
    why: 'An OTP is only for you. A real bank never asks you to tell them the code.',
    careful: 'Anyone who has this code can enter your account, even if they say they are from the bank.',
  },
  {
    picture: '📝', text: 'Your finished assignment.',
    options: ['lecturer', 'everyone', 'friends'], answer: 'lecturer',
    why: 'Your lecturer needs it for marking. Others could copy your work.',
    careful: 'If others get this file, they may copy it. Who really needs it?',
  },
  {
    picture: '🩺', text: 'Your medical test results.',
    options: ['doctor', 'class', 'everyone'], answer: 'doctor',
    why: 'Health records are confidential. Your doctor needs them to treat you.',
    careful: 'Health information is very private. Who needs it to help you?',
  },
  {
    picture: '📧', text: 'A strange email on your office computer. It asks for your password.',
    options: ['it', 'friends', 'everyone'], answer: 'it',
    why: 'Report phishing to the IT team, so that they can protect everybody else.',
    careful: 'Do not pass a dangerous email around. Who can investigate it safely?',
  },
  {
    picture: '✈️', text: 'A photo of your boarding pass, so that someone can pick you up.',
    options: ['family', 'everyone', 'class'], answer: 'family',
    why: 'A boarding pass shows personal details, and tells strangers that you are away. Keep it with people you trust.',
    careful: 'It shows your name, your booking code and that you are not at home. Who can you trust with that?',
  },
  {
    picture: '🔑', text: 'Your email password.',
    options: ['me', 'friends', 'it'], answer: 'me',
    why: 'Never share a password. Even the IT team can help you without knowing it.',
    careful: 'Does anybody else ever need your password?',
  },
  {
    picture: '💌', text: 'An invitation to your birthday party, with your home address.',
    options: ['friends', 'everyone', 'bank'], answer: 'friends',
    why: 'Your address is personal. Give it only to the people you invite.',
    careful: 'The message shows where you live. Who is coming to the party?',
  },
  {
    picture: '💳', text: 'Your bank card was stolen!',
    options: ['bank', 'everyone', 'friends'], answer: 'bank',
    why: 'Tell the bank first, using its official number. It can block the card at once.',
    careful: 'You must act fast. Who can block the card?',
  },
  {
    picture: '💡', text: 'A tip: "Update your apps to close security holes."',
    options: ['everyone', 'me', 'doctor'], answer: 'everyone',
    why: 'Good security advice helps everybody. Share it widely!',
    careful: 'There is nothing private in this tip. Who could it help?',
  },
  {
    picture: '📄', text: 'A list of student marks and ID numbers that was sent to you by mistake.',
    options: ['lecturer', 'class', 'everyone'], answer: 'lecturer',
    why: 'Tell the lecturer about the mistake, then delete the file. The marks belong to other people.',
    careful: 'These are other people\'s private details. Who should fix the mistake?',
  },
  {
    picture: '🐞', text: 'You found a bug on the campus website that shows private data.',
    options: ['it', 'everyone', 'class'], answer: 'it',
    why: 'Report the bug privately to the people who can fix it. This is called responsible disclosure.',
    careful: 'If many people hear about the bug, someone may abuse it. Who can fix it?',
  },
]
