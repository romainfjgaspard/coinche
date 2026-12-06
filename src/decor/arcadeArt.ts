/**
 * The Arcade's pixel art (docs/DECOR.md), drawn by the app: its colours, the little
 * monster in its poses, a coin of the arcade, a heart of the monster's lives; its card
 * back and the thumbnail of the decor panel, as SVG documents built from them. The monster
 * is the app's own creature, a one-eyed blob with two horns: no character of a real video
 * game. Pure.
 */
import { COINS_AT_START } from './arcade'
import { type Sprite, pixelText, spriteRuns, spriteSize } from './pixels'

/** The colours of the sprites, one character each. */
export const ARCADE_INK = {
  n: '#07071a',
  p: '#ff4fd8',
  c: '#36e6ff',
  w: '#ffffff',
  k: '#160b2e',
  y: '#ffd23f',
  Y: '#d79a16',
  o: '#7a5408',
  r: '#ff3b5c',
  g: '#d9a441',
  b: '#7fa8c9',
} as const

/** The monster, 12 × 12: waiting, jumping at the coinche, knocked out once out of lives. */
export const MONSTER = {
  idle: [
    '..p......p..',
    '..pp....pp..',
    '...cccccc...',
    '..cccccccc..',
    '.cccwwwwccc.',
    '.ccwwkkwwcc.',
    '.ccwwkkwwcc.',
    '.cccwwwwccc.',
    '.cccccccccc.',
    '.cckkkkkkcc.',
    '..cccccccc..',
    '..pp....pp..',
  ],
  jump: [
    '.p........p.',
    '..pp....pp..',
    '...cccccc...',
    '..ccwwwwcc..',
    '.ccwwkkwwcc.',
    '.ccwwkkwwcc.',
    '.cccwwwwccc.',
    'cccccccccccc',
    '.cckk..kkcc.',
    '..cckkkkcc..',
    '...cccccc...',
    '..p......p..',
  ],
  ko: [
    '..p......p..',
    '..pp....pp..',
    '...cccccc...',
    '..cccccccc..',
    '.ccwkwwkwcc.',
    '.ccwwkkwwcc.',
    '.ccwwkkwwcc.',
    '.ccwkwwkwcc.',
    '.cccccccccc.',
    '.ccc.kk.ccc.',
    '..cccccccc..',
    '..pp....pp..',
  ],
} as const satisfies Record<string, Sprite>
export type MonsterPose = keyof typeof MONSTER

/**
 * An arcade token seen a little from above, as it lies on a pile: 11 × 7, its face and the
 * hole in its middle on top, its edge below. On a pile, a token covers the face of the one
 * under it and shows its edge.
 */
export const COIN: Sprite = [
  '...ooooo...',
  '.ooyyyyyoo.',
  'oywyyyyyyYo',
  'oyyyYkYyyYo',
  'oYYyyyyyYYo',
  'oyyyyyyyyYo',
  '.ooooooooo.',
]
/** The rise of a token on the one under it, in pixels: the edge each token shows. */
export const COIN_STEP = 2

/**
 * A pile of `count` tokens in a box that holds a whole game's, in pixels: its width and
 * height, and the top of each token from the bottom one up. The box never changes with the
 * count, so that the pile goes down in place.
 */
export function coinPile(count: number): { w: number; h: number; tops: number[] } {
  const coin = spriteSize(COIN)
  const h = coin.h + (COINS_AT_START - 1) * COIN_STEP
  const n = Math.max(0, Math.min(count, COINS_AT_START))
  return { w: coin.w, h, tops: Array.from({ length: n }, (_, i) => h - coin.h - i * COIN_STEP) }
}
/** A heart of the monster's lives: 5 × 5. */
export const HEART: Sprite = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..']

/** A sprite drawn at `(x, y)`, each pixel `scale` units wide, in SVG rectangles. */
function spriteAt(
  sprite: Sprite,
  x: number,
  y: number,
  scale: number,
  ink: Record<string, string> = ARCADE_INK,
) {
  return spriteRuns(sprite)
    .map(
      (r) =>
        `<rect x="${x + r.x * scale}" y="${y + r.y * scale}" width="${r.w * scale}" height="${scale}" fill="${ink[r.c] ?? r.c}"/>`,
    )
    .join('')
}

/** A soft glow under a neon line, the same filter in the back and the thumbnail. */
const GLOW =
  '<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>'
const neonRect = (x: number, y: number, w: number, h: number, r: number, colour: string, width: number) => {
  const rect = `x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${colour}"`
  return `<rect ${rect} stroke-width="${width * 2.2}" opacity=".55" filter="url(#glow)"/><rect ${rect} stroke-width="${width}"/>`
}

/** The stars of a back or a thumbnail: fixed specks, brighter here and there. */
const specks = (points: readonly [number, number, number][]) =>
  points
    .map(
      ([x, y, s]) =>
        `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#ffffff" opacity="${s > 1.5 ? 0.7 : 0.4}"/>`,
    )
    .join('')

/**
 * The Arcade's back, on a 100 × 144 card: black glass, a pink neon frame and a cyan one
 * inside, the monster in the middle, a few stars. Its large shapes read on the smallest
 * backs, those of the opponents on the phone.
 */
export function arcadeBackSvg(): string {
  const monster = spriteSize(MONSTER.idle)
  const scale = 3.5
  const mx = 50 - (monster.w * scale) / 2
  const my = 72 - (monster.h * scale) / 2
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 144">' +
    `<defs>${GLOW}</defs>` +
    `<rect width="100" height="144" fill="${ARCADE_INK.n}"/>` +
    specks([
      [22, 24, 2],
      [74, 30, 1.4],
      [28, 112, 1.4],
      [70, 116, 2],
      [80, 70, 1.4],
      [18, 66, 1.4],
    ]) +
    neonRect(7, 7, 86, 130, 7, ARCADE_INK.p, 2.2) +
    neonRect(13, 13, 74, 118, 4, ARCADE_INK.c, 1.2) +
    `<g shape-rendering="crispEdges">${spriteAt(MONSTER.idle, mx, my, scale)}</g>` +
    '</svg>'
  )
}

/**
 * The Arcade's thumbnail in the decor panel, 5:3 like the pictures of the others: a corner
 * of the glass table and its neon, two cards, a pile of coins, the monster, the score.
 */
export function arcadeTileSvg(): string {
  const card = (x: number, y: number, suit: Sprite, colour: string) =>
    `<rect x="${x}" y="${y}" width="30" height="43" rx="3" fill="#fbf8f0"/>` +
    spriteAt(suit, x + 10, y + 16, 2, { r: colour, k: colour })
  const spade: Sprite = ['..k..', '.kkk.', 'kkkkk', '..k..', '.kkk.']
  const pile = [0, 1, 2, 3, 4].map((i) => spriteAt(COIN, 24, 86 - i * COIN_STEP * 2, 2)).join('')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">' +
    `<defs>${GLOW}<radialGradient id="screen" cx="50%" cy="55%" r="60%"><stop offset="0" stop-color="#2a1d6e" stop-opacity=".55"/><stop offset="1" stop-color="#07071a" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="200" height="120" fill="${ARCADE_INK.n}"/>` +
    '<rect width="200" height="120" fill="url(#screen)"/>' +
    specks([
      [60, 20, 1.4],
      [150, 26, 2],
      [120, 100, 1.4],
      [176, 84, 1.4],
      [96, 12, 1.4],
    ]) +
    neonRect(8, 8, 184, 104, 14, ARCADE_INK.p, 2) +
    neonRect(14, 14, 172, 92, 10, ARCADE_INK.c, 1) +
    '<g shape-rendering="crispEdges">' +
    card(76, 40, HEART, '#c0392b') +
    card(108, 44, spade, '#1d1d2b') +
    pile +
    spriteAt(MONSTER.idle, 150, 70, 2.5) +
    spriteAt(pixelText('NOUS 0340', 'g'), 24, 22, 1.6) +
    spriteAt(pixelText('EUX 0260', 'b'), 24, 33, 1.6) +
    '</g></svg>'
  )
}

/** An SVG as an address an image or a CSS background can show. */
export const svgUri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`
