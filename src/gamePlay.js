import { PhishBoard, TowerBoard, KindBoard, RiverBoard, RolesBoard } from './GameBoards'
import {
  ZooBoard, TrainBoard, TempleBoard, CableBoard, OfficeBoard, PatrolBoard, WheelBoard, ChatBoard, GateBoard, ShopBoard,
} from './ArcadeBoards'
import {
  BattleBoard, BridgeBoard, ClawBoard, PatchBoard, BaseBoard, CityBoard, CometBoard, DashBoard, HatBoard, KeyBoard, LawBoard, LockdownBoard, RiskBoard, RobotBoard, RocketBoard, TrickBoard,
} from './ArenaBoards'
import { shopCost } from './lib/shopCost'

const setAnswer = (value) => ({ set: value })
const mapAnswer = (value) => ({ map: value })
const choiceAnswer = (value) => ({ choice: value })
const complete = (list) => (value, level) => Object.keys(value).length === level[list].length
const rightOf = (what) => ({ found, total }) => [`${found} of ${total} ${what} right.`]
// The 3D games: shoot, mark, choose, protect, build
const missed = (what) => ({ found, total, extra }) => [
  found < total && `You found ${found} of ${total} ${what}.`,
  extra > 0 && `${extra} of your choices ${extra === 1 ? 'is' : 'are'} not a target.`,
]
const aimAt = (Board, button) => ({ Board, empty: [], answer: setAnswer, ready: (value) => value.length > 0, button, wrong: missed('targets') })
const choose = (Board, button) => ({ Board, empty: {}, answer: mapAnswer, ready: complete('items'), button: () => button, wrong: rightOf('answers are') })
const protect = (Board, button) => ({ Board, empty: {}, answer: mapAnswer, ready: complete('places'), button: () => button, wrong: rightOf('places are') })
const shoot = (Board) => ({ Board, empty: '', answer: choiceAnswer, ready: Boolean, button: () => 'Fire! 🔥', wrong: () => ['The shot bounced off!'], flight: 0.8 })
const build = (Board, button) => ({ Board, empty: {}, answer: mapAnswer, ready: complete('items'), button: () => button, wrong: rightOf('parts are') })
const labelled = (value, level) => Object.keys(value).length === level.people.length

// The way to play a game: many games can share a board.
export const boardOf = (game) => game.board ?? game.id

// How each game plays: its board, an empty answer, when the answer can be sent,
// the text of the button, and what to say about a wrong answer.
export const PLAY = {
  phish: {
    Board: PhishBoard,
    empty: [],
    answer: (value) => ({ set: value }),
    ready: () => true,
    button: (value) => (value.length ? `Report ${value.length} red flag${value.length === 1 ? '' : 's'} 🚩` : 'This message is safe ✅'),
    wrong: ({ found, extra }) => [
      found > 0 && `You found ${found} red flag${found === 1 ? '' : 's'}, but that is not everything.`,
      extra > 0 && `${extra} part${extra === 1 ? '' : 's'} that you marked ${extra === 1 ? 'is' : 'are'} fine.`,
    ],
  },
  tower: {
    Board: TowerBoard,
    empty: [],
    answer: (value) => ({ set: value }),
    ready: (value) => value.length === 4,
    button: () => 'Test the Tower 🏰',
    wrong: ({ found }) => [`${found} of your 4 blocks ${found === 1 ? 'is' : 'are'} strong.`],
  },
  kind: {
    Board: KindBoard,
    empty: {},
    answer: (value) => ({ map: value }),
    ready: labelled,
    button: () => 'Send Answers 💌',
    wrong: ({ found, total }) => [`${found} of ${total} answers are right.`],
  },
  river: {
    Board: RiverBoard,
    empty: '',
    answer: (value) => ({ choice: value }),
    ready: Boolean,
    button: () => 'Jump! 💦',
    wrong: () => ['Splash! That stone was false.'],
  },
  roles: {
    Board: RolesBoard,
    empty: {},
    answer: (value) => ({ map: value }),
    ready: labelled,
    button: () => 'Close the Case 🔎',
    wrong: ({ found, total }) => [`${found} of ${total} roles are right.`],
  },
  zoo: {
    Board: ZooBoard, empty: '', answer: choiceAnswer, ready: Boolean,
    button: () => 'Lock the Cage 🔒',
    wrong: () => ['It jumped out of the cage!'],
  },
  train: {
    Board: TrainBoard, empty: {}, answer: mapAnswer, ready: complete('cars'),
    button: () => 'Send the Train 🚂',
    wrong: ({ found, total }) => [`${found} of ${total} wagons are in the right place.`],
  },
  temple: {
    Board: TempleBoard, empty: {}, answer: mapAnswer, ready: complete('items'),
    button: () => 'Check the Temples ⚖️',
    wrong: rightOf('cards are'),
  },
  cable: {
    Board: CableBoard, empty: {}, answer: mapAnswer, ready: complete('left'),
    button: () => 'Switch On ⚡',
    wrong: rightOf('cables are'),
  },
  office: {
    Board: OfficeBoard, empty: [], answer: setAnswer, ready: (value) => value.length > 0,
    button: (value) => `Report ${value.length} danger${value.length === 1 ? '' : 's'} ⚠️`,
    wrong: ({ found, total, extra }) => [
      found < total && `You found ${found} of ${total} dangers.`,
      extra > 0 && `${extra} thing${extra === 1 ? '' : 's'} that you marked ${extra === 1 ? 'is' : 'are'} fine.`,
    ],
  },
  patrol: {
    Board: PatrolBoard, empty: {}, answer: mapAnswer, ready: complete('packets'),
    button: () => 'Open the Gate 🚦',
    wrong: rightOf('packets are'),
  },
  wheel: {
    Board: WheelBoard, empty: '0', answer: choiceAnswer, ready: (value) => value !== '0',
    button: () => 'Open the Safe 🔓',
    wrong: () => ['The safe stays closed.'],
  },
  chat: {
    Board: ChatBoard, empty: {}, answer: mapAnswer, ready: complete('rounds'),
    button: () => 'Send the Report 🚨',
    wrong: ({ found, total }) => [`${found} of ${total} replies are safe.`],
  },
  gate: {
    Board: GateBoard, empty: [], answer: setAnswer, ready: () => true,
    button: (value) => (value.length ? `Install with ${value.length} permission${value.length === 1 ? '' : 's'} 📲` : 'Install with no permissions 📲'),
    wrong: ({ found, total, extra }) => [
      found < total && 'The app cannot do its job yet.',
      extra > 0 && `${extra} permission${extra === 1 ? '' : 's'} too many.`,
    ],
  },
  shop: {
    Board: ShopBoard, empty: [], answer: setAnswer,
    ready: (value, level) => value.length > 0 && shopCost(value, level) <= level.budget,
    button: () => 'Pay 🪙',
    wrong: () => ['A threat is still open, or you paid too much for one.'],
  },
  comet: aimAt(CometBoard, () => 'Report to Base 📡'),
  justice: aimAt(LawBoard, () => 'Close the Case ⚖️'),
  tricks: aimAt(TrickBoard, (value) => `Report ${value.length} trick${value.length === 1 ? '' : 's'} 🚨`),
  radar: aimAt(RiskBoard, () => 'Send the Report 📋'),
  hats: choose(HatBoard, 'Check My Run 🏁'),
  dash: choose(DashBoard, 'Check My Run 🏁'),
  robot: choose(RobotBoard, 'Check My Work ✅'),
  vault: choose(RobotBoard, 'Check My Work ✅'),
  crystal: protect(CityBoard, 'Switch On the Shields 🛡️'),
  lockdown: protect(LockdownBoard, 'Start the Lockdown 🔒'),
  antidote: shoot(PatchBoard),
  keyshot: shoot(KeyBoard),
  battle: { ...shoot(BattleBoard), button: () => 'Use Your Power! ⚡', wrong: () => ['The boss hit you!'] },
  bridge: choose(BridgeBoard, 'Cross the Bridge 🏁'),
  claw: aimAt(ClawBoard, (value) => `Check ${value.length} prize${value.length === 1 ? '' : 's'} 🎁`),
  skybase: build(BaseBoard, 'Test the Building 🏗️'),
  rocket: build(RocketBoard, 'Launch! 🚀'),
}
