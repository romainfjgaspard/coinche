/**
 * The Arcade deck (docs/DECOR.md, A7): 32 cards drawn by the app in pixels, 57 × 82 each,
 * the size of the Arcade's back, on cream paper, red and black. A pip card lays its suits
 * out as a real card does, its index (the pixel font redrawn ten pixels high) top left and
 * turned bottom right; the ace carries one large suit, drawn by hand; the jack, the queen
 * and the king are monsters of the arcade, cousins of the table's, each on a little
 * screen: one kind of monster per suit, the king crowned and caped, the queen in a tiara
 * and her hair, the jack in a cap. Pure: sprites, the SVG documents built from them, and
 * the marks a card's state lays over it.
 */
import { type Card, type Rank, type Suit, rankOf, suitOf } from '../game/cards'
import { RANK_LABEL, pipLayout } from '../game/display'
import {
  type CellRect,
  type PixelRect,
  type Sprite,
  bandRuns,
  grow,
  halo,
  pixelText,
  scale2x,
  spriteSize,
  svgOf,
} from './pixels'

/** The size of an Arcade card, in pixels of the grid. */
export const CARD_SIZE = { w: 57, h: 82 } as const

/** The size of a card shown as a thumbnail (the last trick on a phone, the decor panel). */
export const MINI_SIZE = { w: 19, h: 27 } as const

/** A suit as a pip of the pip cards, 9 × 9, in ink `x`. */
const PIP: Record<Suit, Sprite> = {
  h: [
    '.xx...xx.',
    'xxxx.xxxx',
    'xxxxxxxxx',
    'xxxxxxxxx',
    'xxxxxxxxx',
    '.xxxxxxx.',
    '..xxxxx..',
    '...xxx...',
    '....x....',
  ],
  d: [
    '....x....',
    '...xxx...',
    '..xxxxx..',
    '.xxxxxxx.',
    'xxxxxxxxx',
    '.xxxxxxx.',
    '..xxxxx..',
    '...xxx...',
    '....x....',
  ],
  s: [
    '....x....',
    '...xxx...',
    '..xxxxx..',
    '.xxxxxxx.',
    'xxxxxxxxx',
    'xxxxxxxxx',
    '.xx.x.xx.',
    '....x....',
    '...xxx...',
  ],
  c: [
    '...xxx...',
    '..xxxxx..',
    '..xxxxx..',
    'xx.xxx.xx',
    'xxxxxxxxx',
    'xxxxxxxxx',
    'xx..x..xx',
    '....x....',
    '...xxx...',
  ],
}

/** A suit as the pips of a pip card draw it, 9 × 9, in ink `x`. */
export const pipSuit = (suit: Suit): Sprite => PIP[suit]

/**
 * A suit as the ace carries it, in the middle of the card, drawn by hand at about twice a
 * pip (never a pip refined by Scale2x, which joined the leaves of the spade and the club
 * by their corners): no two inked pixels meet at a corner alone. In ink `x`.
 */
const ACE: Record<Suit, Sprite> = {
  h: [
    '..xxxx.....xxxx..',
    '.xxxxxx...xxxxxx.',
    'xxxxxxxx.xxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxx.',
    '.xxxxxxxxxxxxxxx.',
    '..xxxxxxxxxxxxx..',
    '...xxxxxxxxxxx...',
    '....xxxxxxxxx....',
    '.....xxxxxxx.....',
    '......xxxxx......',
    '.......xxx.......',
    '........x........',
  ],
  d: [
    '......x......',
    '.....xxx.....',
    '.....xxx.....',
    '....xxxxx....',
    '....xxxxx....',
    '...xxxxxxx...',
    '..xxxxxxxxx..',
    '.xxxxxxxxxxx.',
    'xxxxxxxxxxxxx',
    '.xxxxxxxxxxx.',
    '..xxxxxxxxx..',
    '...xxxxxxx...',
    '....xxxxx....',
    '....xxxxx....',
    '.....xxx.....',
    '.....xxx.....',
    '......x......',
  ],
  s: [
    '........x........',
    '.......xxx.......',
    '......xxxxx......',
    '.....xxxxxxx.....',
    '....xxxxxxxxx....',
    '...xxxxxxxxxxx...',
    '..xxxxxxxxxxxxx..',
    '.xxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxx.',
    '..xxxxxxxxxxxxx..',
    '...xxx.xxx.xxx...',
    '.......xxx.......',
    '......xxxxx......',
    '....xxxxxxxxx....',
  ],
  c: [
    '......xxxxx......',
    '.....xxxxxxx.....',
    '....xxxxxxxxx....',
    '....xxxxxxxxx....',
    '....xxxxxxxxx....',
    '.....xxxxxxx.....',
    '..xx..xxxxx..xx..',
    '.xxxx.xxxxx.xxxx.',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxx.',
    '..xxxxx.x.xxxxx..',
    '....xx..x..xx....',
    '........x........',
    '.......xxx.......',
    '.....xxxxxxx.....',
  ],
}

/** The ace's suit (`ACE`). */
export const aceSuit = (suit: Suit): Sprite => ACE[suit]

/**
 * The ranks as the index writes them, ten pixels high: the pixel font redrawn with twice
 * the pixels, its strokes two pixels wide. The 1 of the 10 is narrower, that the 10 keeps
 * clear of the pips.
 */
const INDEX_GLYPH: Record<string, Sprite> = {
  '1': ['.xx.', 'xxx.', '.xx.', '.xx.', '.xx.', '.xx.', '.xx.', '.xx.', '.xx.', 'xxxx'],
  '10': [
    '.xx..xxx.',
    'xxx.xx.xx',
    '.xx.xx.xx',
    '.xx.xx.xx',
    '.xx.xx.xx',
    '.xx.xx.xx',
    '.xx.xx.xx',
    '.xx.xx.xx',
    '.xx.xx.xx',
    '.xx..xxx.',
  ],
  '7': ['xxxxxx', 'xxxxxx', '....xx', '....xx', '...xx.', '...xx.', '..xx..', '..xx..', '..xx..', '..xx..'],
  '8': ['.xxxx.', 'xx..xx', 'xx..xx', 'xx..xx', '.xxxx.', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', '.xxxx.'],
  '9': ['.xxxx.', 'xx..xx', 'xx..xx', 'xx..xx', '.xxxxx', '....xx', '....xx', '....xx', 'xx..xx', '.xxxx.'],
  V: ['xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', '.xxxx.', '.xxxx.', '..xx..'],
  D: ['xxxxx.', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xxxxx.'],
  R: ['xxxxx.', 'xx..xx', 'xx..xx', 'xx..xx', 'xxxxx.', 'xxxx..', 'xx.xx.', 'xx..xx', 'xx..xx', 'xx..xx'],
}

/** A suit as the index writes it, 7 × 7, in ink `x`. */
const SMALL_PIP: Record<Suit, Sprite> = {
  h: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
  d: ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
  s: ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', 'xxxxxxx', '.x.x.x.', '..xxx..'],
  c: ['..xxx..', '..xxx..', 'xx.x.xx', 'xxxxxxx', 'xx.x.xx', '...x...', '..xxx..'],
}

/** The suit as the index writes it (`SMALL_PIP`): the one the game screen shows at the Arcade. */
export const indexSuit = (suit: Suit): Sprite => SMALL_PIP[suit]

/**
 * The body of each suit's monster, 16 × 15: `b` its body, `B` its shade, `w` and `k` its
 * eyes, `m` its mouth, `a` its horns, wings, leaves or feet.
 */
const BODY: Record<Suit, Sprite> = {
  // Hearts: the table's one-eyed blob, its horns and its feet.
  h: [
    '..a....bbbb...a.',
    '..aa.bbbbbbbBaa.',
    '...abbbbbbbbbB..',
    '..bbbbwwwwwbbbB.',
    '.bbbbwwwwwwwbbBB',
    '.bbbwwwwkkwwwbBB',
    '.bbbwwwwkkwwwbBB',
    '.bbbbwwwwwwwbbBB',
    '.bbbbbwwwwwbbbBB',
    '.bbbbbbbbbbbbbBB',
    '.bbbmmmmmmmmbbBB',
    '..bbbmwmmwmbbBB.',
    '...bbbbbbbbbBB..',
    '....aa....aa....',
    '...aaa....aaa...',
  ],
  // Diamonds: a cut stone with two square eyes, pointed above and below.
  d: [
    '.......bB.......',
    '......bbbB......',
    '.....bbbbbB.....',
    '....bbbbbbbB....',
    '...bwwbbbwwbB...',
    '..bbwkbbbwkbBB..',
    '.bbbbbbbbbbbbBB.',
    'bbbbbbbbbbbbbbBB',
    '.bbbmmmmmmmmbBB.',
    '..bbbwmwwmwbBB..',
    '...bbbbbbbbBB...',
    '....bbbbbbBB....',
    '.....bbbbBB.....',
    '....aa....aa....',
    '...aaa....aaa...',
  ],
  // Spades: a pointed imp with bat wings and two fangs.
  s: [
    '.......bB.......',
    '......bbbB......',
    '.....bbbbbB.....',
    '....bbbbbbbB....',
    'a..bwwbbbwwbB..a',
    'aa.bkwbbbkwbB.aa',
    'aaabbbbbbbbbBaaa',
    'aaabbbbbbbbbBaaa',
    '.aabbmmmmmmbBaa.',
    '..abbwmmmmwbBa..',
    '...bbbbbbbbbB...',
    '....bbbbbbbB....',
    '.....bbbbbB.....',
    '....aa....aa....',
    '...aaa....aaa...',
  ],
  // Clubs: a sprout of three lobes, its eyes in the top one.
  c: [
    '......bbbB......',
    '.....bbbbbB.....',
    '....bwwbwwbB....',
    '....bkwbkwbB....',
    '.....bbbbbB.....',
    '.bbbbbmmmbbbbbB.',
    'bbbbbbmwmbbbbbBB',
    'bbbbbbbbbbbbbbBB',
    'bbbbbbbbbbbbbbBB',
    '.bbbbB.bB.bbbbB.',
    '..bbB..bB..bbB..',
    '......bbbB......',
    '.....bbbbbB.....',
    '....aa....aa....',
    '...aaa....aaa...',
  ],
}

/**
 * What a court card's monster wears on its head, 16 × 6, laid over the top of its body:
 * the king's crown, the queen's tiara, the jack's cap and its feather. `y` gold, `Y` its
 * shade, `j` a jewel, `u` the cap, `v` the feather.
 */
const HEADGEAR: Record<'J' | 'Q' | 'K', Sprite> = {
  K: [
    '..y....yy....y..',
    '..yy..yyyy..yy..',
    '..yyyyyyyyyyyy..',
    '..yjyyyjjyyyjy..',
    '..YYYYYYYYYYYY..',
    '................',
  ],
  Q: [
    '.......jj.......',
    '.....y.yy.y.....',
    '....yyyyyyyy....',
    '....YYYYYYYY....',
    '................',
    '................',
  ],
  J: [
    '..........v.....',
    '.........vv.....',
    '.....uuuuuv.....',
    '...uuuuuuuuuu...',
    '..uuuuuuuuuuuu..',
    '................',
  ],
}

/**
 * What sets the ranks apart besides the headgear, on the monster's 16 × 19 grid: the
 * king's cape behind it (`r`, its ermine `g`), the queen's hair over it (`h`).
 */
const CAPE: Sprite = [
  ...Array(9).fill('................'),
  '...rrrrrrrrrr...',
  '..rrrrrrrrrrrr..',
  '..rrrrrrrrrrrr..',
  '.rrrrrrrrrrrrrr.',
  '.rrrrrrrrrrrrrr.',
  '.rrrrrrrrrrrrrr.',
  'rrrrrrrrrrrrrrrr',
  'rrrrrrrrrrrrrrrr',
  'gggggggggggggggg',
  'g.g.g.g..g.g.g.g',
]
const HAIR: Sprite = [
  '................',
  '................',
  '................',
  '....hhhhhhhh....',
  '...hhhhhhhhhh...',
  '..hhh......hhh..',
  '..hh........hh..',
  '.hhh........hhh.',
  '.hh..........hh.',
  '.hh..........hh.',
  '.hh..........hh.',
  '.hhh........hhh.',
  '..hh........hh..',
  '..h..........h..',
]

/** The word a court card writes under its monster. */
const COURT_NAME: Record<'J' | 'Q' | 'K', string> = { J: 'VALET', Q: 'DAME', K: 'ROI' }

/** The colours of each suit's monster. */
export const MONSTER_INK: Record<Suit, Record<string, string>> = {
  h: { b: '#ff5a7a', B: '#b3264a', a: '#ff9ec7', m: '#5a0e24', w: '#ffffff', k: '#160b2e' },
  d: { b: '#ffa53a', B: '#b8620f', a: '#ffd23f', m: '#5a2a06', w: '#ffffff', k: '#160b2e' },
  s: { b: '#7c6cff', B: '#3f2fb0', a: '#36e6ff', m: '#1a0f4a', w: '#ffffff', k: '#160b2e' },
  c: { b: '#3ccf6e', B: '#1d7a3e', a: '#b6ff5a', m: '#0b3a1c', w: '#ffffff', k: '#160b2e' },
}

/** The colours shared by every monster's headgear, and its outline. */
const HEAD_INK = {
  y: '#ffd23f',
  Y: '#c98a10',
  j: '#ff3b5c',
  u: '#2b2f6b',
  v: '#36e6ff',
  o: '#160b2e',
  r: '#c8203f',
  g: '#f5f3ff',
  h: '#5b2a86',
}

/** The colours of a court card's screen: its neon, its glass, its stars, its words. */
const SCREEN_INK = { p: '#ff4fd8', f: '#15163a', z: '#8a90c8', Z: '#36e6ff' }

/**
 * The paper of the cards and its suits (A7, Romain's choice): cream paper in a dark
 * outline, red and black as a real deck; the court cards' screens stay dark.
 */
const PAPER_INK = { O: '#160b2e', e: '#f4eedd', F: '#160b2e' }
const SUIT_INK = { red: '#d8283c', black: '#1c1a3a' }

const RED: readonly Suit[] = ['h', 'd']

/** A grid of pixels being drawn on: rows of characters, `.` where nothing is. */
type Grid = string[][]

const blank = (w: number, h: number): Grid => Array.from({ length: h }, () => Array(w).fill('.'))

/** Lays a sprite on the grid, its top left at (x, y): its empty pixels leave the grid's. */
function stamp(grid: Grid, sprite: Sprite, x: number, y: number) {
  sprite.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== '.' && grid[y + j]?.[x + i] !== undefined) grid[y + j][x + i] = c
    }),
  )
}

/** Fills a rounded rectangle, its corners in steps. */
function fill(grid: Grid, rect: CellRect, ink: string) {
  for (const r of bandRuns(rect, null, ink))
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (grid[y]) grid[y][x] = ink
}

/** The sprite turned half a turn, as the bottom index and the pips of the lower half are. */
export const turned = (sprite: Sprite): Sprite =>
  [...sprite].reverse().map((row) => [...row].reverse().join(''))

const rows = (grid: Grid): Sprite => grid.map((r) => r.join(''))

/** The index of a card: its rank ten pixels high (`INDEX_GLYPH`), its suit under it. */
export function cardIndex(rank: Rank, suit: Suit): Sprite {
  const label = INDEX_GLYPH[RANK_LABEL[rank]]
  const pip = SMALL_PIP[suit]
  const l = spriteSize(label)
  const p = spriteSize(pip)
  const w = Math.max(l.w, p.w)
  const grid = blank(w, l.h + 2 + p.h)
  stamp(grid, label, Math.floor((w - l.w) / 2), 0)
  stamp(grid, pip, Math.floor((w - p.w) / 2), l.h + 2)
  return rows(grid)
}

/** A court card's monster: its suit's kind, its rank's headgear, its outline, refined by Scale2x. */
export function courtMonster(rank: 'J' | 'Q' | 'K', suit: Suit): Sprite {
  const grid = blank(16, 19)
  if (rank === 'K') stamp(grid, CAPE, 0, 0)
  stamp(grid, BODY[suit], 0, 4)
  if (rank === 'Q') stamp(grid, HAIR, 0, 0)
  stamp(grid, HEADGEAR[rank], 0, 0)
  return halo(scale2x(rows(grid)), 'o')
}

/** The stars on a court card's screen, from its top left corner. */
const COURT_STARS: readonly [number, number][] = [
  [6, 6],
  [27, 9],
  [4, 30],
  [30, 40],
  [8, 63],
  [26, 66],
  [18, 4],
]

const isCourt = (rank: Rank): rank is 'J' | 'Q' | 'K' => rank === 'J' || rank === 'Q' || rank === 'K'

/**
 * An Arcade card on its grid, 57 × 82: the paper in its outline, its corners in steps, the
 * index top left and turned bottom right; the pips where a real card has them, those of
 * the lower half turned; the ace's large suit (`ACE`); a court card's monster in its
 * screen, its name under it. Its characters are the colours of `cardPalette`.
 */
export function cardSprite(card: Card): Sprite {
  const { w, h } = CARD_SIZE
  const rank = rankOf(card)
  const suit = suitOf(card)
  const grid = blank(w, h)
  const card_: CellRect = { x: 0, y: 0, w, h, r: 4 }
  fill(grid, card_, 'O')
  fill(grid, grow(card_, -1), 'e')
  const index = cardIndex(rank, suit)
  stamp(grid, index, 3, 4)
  const i = spriteSize(index)
  stamp(grid, turned(index), w - 3 - i.w, h - 4 - i.h)

  if (isCourt(rank)) {
    const frame: CellRect = { x: 11, y: 4, w: w - 22, h: h - 8, r: 3 }
    fill(grid, frame, 'F')
    fill(grid, grow(frame, -1), 'p')
    fill(grid, grow(frame, -2), 'f')
    for (const [x, y] of COURT_STARS) grid[frame.y + y][frame.x + x] = 'z'
    const monster = courtMonster(rank, suit)
    const m = spriteSize(monster)
    const name = pixelText(COURT_NAME[rank], 'Z')
    const n = spriteSize(name)
    const top = frame.y + Math.floor((frame.h - m.h - 3 - n.h) / 2)
    stamp(grid, monster, frame.x + Math.floor((frame.w - m.w) / 2), top)
    stamp(grid, name, frame.x + Math.floor((frame.w - n.w) / 2), top + m.h + 3)
    return rows(grid)
  }

  // The pips' box, as the Classic deck's: 22 % in from the sides, 9 % from the ends.
  const box = { x: w * 0.22, y: h * 0.09, w: w * 0.56, h: h * 0.82 }
  for (const pip of pipLayout(rank)) {
    const sprite = pip.wide ? ACE[suit] : PIP[suit]
    const s = spriteSize(sprite)
    const cx = box.x + (box.w * pip.x) / 100
    const cy = box.y + (box.h * pip.y) / 100
    stamp(grid, pip.flipped ? turned(sprite) : sprite, Math.round(cx - s.w / 2), Math.round(cy - s.h / 2))
  }
  return rows(grid)
}

/**
 * A pip card as a thumbnail, 19 × 27, where its pips would not read: its rank large, top
 * left, one suit bottom right. A court card keeps its monster, the whole card made small.
 */
export function miniSprite(card: Card): Sprite {
  const { w, h } = MINI_SIZE
  const rank = rankOf(card)
  const suit = suitOf(card)
  const grid = blank(w, h)
  const card_: CellRect = { x: 0, y: 0, w, h, r: 2 }
  fill(grid, card_, 'O')
  fill(grid, grow(card_, -1), 'e')
  stamp(grid, INDEX_GLYPH[RANK_LABEL[rank]], 2, 2)
  stamp(grid, PIP[suit], w - 2 - 9, h - 2 - 9)
  return rows(grid)
}

/** The colours a card of this suit is drawn in, one per character of its sprite. */
export function cardPalette(suit: Suit): Record<string, string> {
  return {
    ...PAPER_INK,
    x: RED.includes(suit) ? SUIT_INK.red : SUIT_INK.black,
    ...MONSTER_INK[suit],
    ...HEAD_INK,
    ...SCREEN_INK,
  }
}

const svgs = new Map<string, string>()

/**
 * A card as an SVG document, crisp at any size (`shape-rendering="crispEdges"`), or its
 * thumbnail (`miniSprite`); each built once.
 */
export function arcadeCardSvg(card: Card, thumbnail = false): string {
  const key = `${card}${thumbnail ? '-mini' : ''}`
  let svg = svgs.get(key)
  if (!svg) {
    const sprite = thumbnail ? miniSprite(card) : cardSprite(card)
    svg = svgOf(sprite, cardPalette(suitOf(card)))
    svgs.set(key, svg)
  }
  return svg
}

/** A mark laid over an Arcade card, in pixels of its grid: rectangles of one colour. */
export interface CardMark {
  rects: PixelRect[]
  fill: string
  opacity: number
}

/** The gold of a trump and of the winning card, as on every deck (D10). */
const GOLD = '#d9a441'

/**
 * What a card's state lays over an Arcade card, on its grid (that of the card, or of the
 * thumbnail), drawn `width` screen pixels wide: the gold band of a trump inside its
 * outline, about as wide as the Classic deck's; the gold ring of the card that wins the
 * trick just outside it, its glow fading in two steps; the veil of a card that cannot be
 * played over its whole shape, last. Every mark follows the card's stepped corners.
 */
export function arcadeMarks(
  state: { trump: boolean; winner: boolean; dimmed: boolean },
  width: number,
  thumbnail: boolean,
): CardMark[] {
  const { w, h } = thumbnail ? MINI_SIZE : CARD_SIZE
  const card: CellRect = { x: 0, y: 0, w, h, r: thumbnail ? 2 : 4 }
  const cell = width / w
  const marks: CardMark[] = []
  if (state.trump) {
    const band = Math.max(1, Math.round(Math.max(2, width * 0.03) / cell))
    marks.push({ rects: bandRuns(grow(card, -1), grow(card, -1 - band), GOLD), fill: GOLD, opacity: 1 })
  }
  if (state.winner)
    for (const [k, opacity] of [
      [1, 1],
      [2, 0.55],
      [3, 0.25],
    ] as const)
      marks.push({ rects: bandRuns(grow(card, k), grow(card, k - 1), GOLD), fill: GOLD, opacity })
  if (state.dimmed) marks.push({ rects: bandRuns(card, null, '#0c2a20'), fill: '#0c2a20', opacity: 0.6 })
  return marks
}
