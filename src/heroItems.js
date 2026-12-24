// What heroes can wear: supabase/hero_shop.sql has the prices. id and slot are the same as there.
// box: where a hat sits on the round picture, as [width, top, turn] in percent and degrees.
export const SLOTS = [['hat', '🎩 Hats'], ['cape', '🦸 Capes'], ['frame', '✨ Frames'], ['pet', '🐾 Pets']]

export const HERO_ITEMS = {
  hat: {
    cap: { name: 'Cyber Cap', picture: '🧢', box: [70, -40, -6] },
    bow: { name: 'Hero Bow', picture: '🎀', box: [50, -22, 0] },
    graduate: { name: 'Genius Hat', picture: '🎓', box: [78, -42, 0] },
    headset: { name: 'Hacker Headset', picture: '🎧', box: [112, -20, 0] },
    helmet: { name: 'Guard Helmet', picture: '🪖', box: [78, -46, 0] },
    tophat: { name: 'White Hat', picture: '🎩', box: [68, -46, 8] },
    crown: { name: 'Champion Crown', picture: '👑', box: [62, -40, 0] },
  },
  cape: {
    red: { name: 'Hero Cape' },
    night: { name: 'Night Cape' },
    matrix: { name: 'Matrix Cape' },
    slayer: { name: 'Boss Slayer Cape' },
    galaxy: { name: 'Galaxy Cape' },
    royal: { name: 'Royal Cape' },
  },
  frame: {
    neon: { name: 'Neon Ring' },
    ice: { name: 'Ice Ring' },
    fire: { name: 'Fire Ring' },
    rainbow: { name: 'Rainbow Ring' },
    legend: { name: 'Legend Ring' },
  },
  pet: {
    chick: { name: 'Pixel Chick', picture: '🐥' },
    cat: { name: 'Hacker Cat', picture: '🐱' },
    ghost: { name: 'Friendly Ghost', picture: '👻' },
    robot: { name: 'Mini Robot', picture: '🤖' },
    unicorn: { name: 'Code Unicorn', picture: '🦄' },
    dragon: { name: 'Firewall Dragon', picture: '🐉' },
  },
}
