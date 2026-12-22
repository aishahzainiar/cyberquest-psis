import { dateLocale } from './lang'

// The themes of the Game Maker. The points and prizes are in supabase/class_games.sql.
// picks: what a student chooses from after a right answer. A race has none: points come at once.
export const THEMES = [
  {
    id: 'vault', title: 'Treasure Vault', picture: '💰', color: 'yellow', unit: 'gold', style: 'Luck and stealing',
    about: 'Open a chest after every right answer. Win gold, double it, or take some from a friend!',
    pickTitle: 'Choose a chest!', picks: [['🎁', 'Left chest'], ['🎁', 'Middle chest'], ['🎁', 'Right chest']],
  },
  {
    id: 'castle', title: 'Haunted Castle', picture: '👻', color: 'purple', unit: 'candy', style: 'Luck and stealing',
    about: 'Every right answer opens a door. Behind it: candy, or a cheeky ghost.',
    pickTitle: 'Choose a door!', picks: [['🚪', 'Left door'], ['🚪', 'Middle door'], ['🚪', 'Right door']],
  },
  {
    id: 'galaxy', title: 'Galaxy Race', picture: '🚀', color: 'cyan', unit: 'light years', style: 'Race, no luck',
    about: 'Right answers move your rocket. Answer many in a row to fly faster!',
  },
  {
    id: 'jungle', title: 'Jungle Run', picture: '🐒', color: 'mint', unit: 'metres', style: 'Race, no luck',
    about: 'Run through the jungle. Every right answer in a row makes you quicker!',
  },
  {
    id: 'sea', title: 'Deep Sea Catch', picture: '🎣', color: 'cyan', unit: 'points', style: 'Lucky catch',
    about: 'Throw your line after every right answer. Will it be a whale, or an old boot?',
    pickTitle: 'Where do you fish?', picks: [['🌊', 'Shallow water'], ['🌊', 'Blue water'], ['🌊', 'Deep water']],
  },
  {
    id: 'dragon', title: 'Dragon Battle', picture: '🐉', color: 'pink', unit: 'damage', style: 'Whole class together',
    about: 'The whole class fights the dragon together. Right answers let you attack!',
    pickTitle: 'Choose your attack!', picks: [['🏹', 'Bow'], ['🪄', 'Magic'], ['🧪', 'Potion']],
  },
]

export const themeOf = (id) => THEMES.find((theme) => theme.id === id) ?? THEMES[0]

export function dragonText({ number }) {
  const beaten = number - 1
  return beaten === 0 ? 'The dragon got away! Try again?' : `The class beat ${beaten} dragon${beaten === 1 ? '' : 's'}!`
}

const CATCHES = {
  boot: ['👢', 'An old boot!'], fish: ['🐟', 'A fish!'], tropical: ['🐠', 'A tropical fish!'], puffer: ['🐡', 'A pufferfish!'],
  octopus: ['🐙', 'An octopus!'], shark: ['🦈', 'A shark!'], whale: ['🐳', 'A whale! Amazing!'],
}

// Such as "Tue 29 Dec, 23:59".
export const dueText = (due) => new Date(due).toLocaleString(dateLocale('en-GB'), {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
})

// Students without a username stay secret, as on the leaderboard.
export const playerName = (name) => name || 'Secret Hero'

// The picture and text of one prize from the database.
export function prizeText(theme, { kind, amount, item, name }) {
  const points = `${Math.abs(amount)} ${theme.unit}`
  switch (kind) {
    case 'catch': return [CATCHES[item][0], CATCHES[item][1], `+${points}`]
    case 'critical': return ['💥', 'Critical hit!', `+${points}`]
    case 'hit': return ['🐉', 'You hit the dragon!', `+${points}`]
    case 'double': return ['💎', 'Jackpot!', `+${points}`]
    case 'steal': return ['🦹', `You took from ${playerName(name)}!`, `+${points}`]
    case 'lose': return ['👻', 'Oh no, a trick!', amount === 0 ? 'But you had nothing to lose' : `-${points}`]
    case 'nothing': return ['📦', 'It is empty!', 'Better luck next time']
    default: return [theme.picture, 'Well done!', `+${points}`]
  }
}
