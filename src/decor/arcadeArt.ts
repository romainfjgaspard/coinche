/**
 * The Arcade's pixel art (docs/DECOR.md), drawn by the app on one grid of pixels: its
 * colours; the monster in its poses, in the colour of a side; the coin slot of each
 * player and its gold coin spinning; a heart of the monster's lives; the planets of the
 * attract screen; the stepped neon of the table; its card back and the thumbnail of the
 * decor panel, as SVG documents built from them. The monster is the app's own creature, a
 * one-eyed blob with two horns: no character of a real video game. Pure.
 */
import type { Side } from './tableScene'
import {
  type CellRect,
  type PixelRect,
  type Sprite,
  bandRuns,
  grow,
  halo,
  mergeRuns,
  pixelText,
  scale2x,
  spriteRuns,
  spriteSize,
} from './pixels'

/** The colours of the sprites, one character each. */
export const ARCADE_INK = {
  /** The black glass, the eye's pupil, a dark line. */
  n: '#07071a',
  k: '#160b2e',
  w: '#ffffff',
  /** The neons, and their glow in darker pixels. */
  p: '#ff4fd8',
  P: '#6a1a5e',
  c: '#36e6ff',
  C: '#0e4c5e',
  /** A coin: its gold, its shade, its rim. */
  y: '#ffd23f',
  Y: '#d79a16',
  o: '#7a5408',
  /** A heart, and its glow. */
  r: '#ff3b5c',
  R: '#5a1222',
  /** The plate of a coin slot: its steel, its lit edge, its shadow; the slot's red light. */
  m: '#262b47',
  M: '#4a5482',
  S: '#141729',
  q: '#6b1424',
  /** The words of the sides under the glass (Nous, Eux), as the score screen writes them. */
  g: '#d9a441',
  b: '#7fa8c9',
} as const

/**
 * The colours of a side's monster, which it wears in place of `b` (its body), `B` (its
 * shade) and `G` (its glow): gold for us, blue for them (the colours that carry a meaning,
 * D10), and at the enculette each player's colour, as on the curves of the stats.
 */
export const SIDE_INK: Record<Side['tone'] | 'third', { b: string; B: string; G: string }> = {
  us: { b: '#d9a441', B: '#8a6420', G: '#3a2a0e' },
  them: { b: '#7fa8c9', B: '#41627d', G: '#16283a' },
  player: { b: '#d9a441', B: '#8a6420', G: '#3a2a0e' },
  third: { b: '#e0876a', B: '#8d4a36', G: '#3d1e15' },
}

/** The colours of the monster of a side (its index among the sides at the enculette). */
export function monsterInk(tone: Side['tone'], side: number): Record<string, string> {
  const own = tone !== 'player' ? SIDE_INK[tone] : [SIDE_INK.us, SIDE_INK.them, SIDE_INK.third][side % 3]
  return { ...ARCADE_INK, ...own }
}

/**
 * The monster on 12 × 12, its body `b` and shade `B` in the colour of its side, its horns
 * and feet in neon pink: waiting, jumping, knocked out once out of lives.
 */
export const MONSTER_BASE = {
  idle: [
    '..p......p..',
    '..pp....pp..',
    '...bbbbbB...',
    '..bbbbbbbB..',
    '.bbbwwwwbbB.',
    '.bbwwkkwwbB.',
    '.bbwwkkwwbB.',
    '.bbbwwwwbbB.',
    'bbbbbbbbbbBB',
    '.bbkkkkkkbB.',
    '..bbbbbbbB..',
    '..pp....pp..',
  ],
  jump: [
    '.p........p.',
    '..pp....pp..',
    '...bbbbbB...',
    'b.bbwwwwbB.B',
    'bbbwwkkwwbBB',
    '.bbwwkkwwbB.',
    '.bbbwwwwbbB.',
    '.bbbbbbbbbB.',
    '.bbk....kbB.',
    '..bbkkkkbB..',
    '...bbbbbB...',
    '..p......p..',
  ],
  ko: [
    '..p......p..',
    '..pp....pp..',
    '...bbbbbB...',
    '..bbbbbbbB..',
    '.bbwkwwkwbB.',
    '.bbwwkkwwbB.',
    '.bbwwkkwwbB.',
    '.bbwkwwkwbB.',
    'bbbbbbbbbbBB',
    '.bbb.kk.bbB.',
    '..bbbbbbbB..',
    '..pp....pp..',
  ],
} as const satisfies Record<string, Sprite>
export type MonsterPose = keyof typeof MONSTER_BASE

/**
 * The monster at its two sizes, each in its glow of darker pixels (`G`): `small`, its 12 ×
 * 12 drawing; `large`, twice the pixels (Scale2x), never pixels twice as big.
 */
export const MONSTER = {
  small: Object.fromEntries(
    Object.entries(MONSTER_BASE).map(([pose, sprite]) => [pose, halo(sprite, 'G')]),
  ) as Record<MonsterPose, Sprite>,
  large: Object.fromEntries(
    Object.entries(MONSTER_BASE).map(([pose, sprite]) => [pose, halo(scale2x(sprite), 'G')]),
  ) as Record<MonsterPose, Sprite>,
}
export type MonsterSize = keyof typeof MONSTER

/** A heart of the monster's lives: 5 × 5, in its glow. */
export const HEART: Sprite = halo(['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], 'R')

/**
 * The gold coin of a slot seen from the front, marked with a C, and its turn: the face,
 * narrower, its edge, narrower again the other way, back to the face. 9 × 9 each, so that
 * one replaces the other in place.
 */
export const COIN_TURN: readonly Sprite[] = [
  [
    '..ooooo..',
    '.oywyyyo.',
    'oywyooyYo',
    'oyyoyyyYo',
    'oyyoyyyYo',
    'oyyoyyyYo',
    'oyyyooyYo',
    '.oyyyyYo.',
    '..ooooo..',
  ],
  [
    '...ooo...',
    '..oyyYo..',
    '..oyoYo..',
    '..ooyYo..',
    '..ooyYo..',
    '..ooyYo..',
    '..oyoYo..',
    '..oyyYo..',
    '...ooo...',
  ],
  [
    '....o....',
    '...oyo...',
    '...oyo...',
    '...oyo...',
    '...oyo...',
    '...oyo...',
    '...oyo...',
    '...oyo...',
    '....o....',
  ],
  [
    '...ooo...',
    '..oYyyo..',
    '..oYoyo..',
    '..oYyoo..',
    '..oYyoo..',
    '..oYyoo..',
    '..oYoyo..',
    '..oYyyo..',
    '...ooo...',
  ],
]
export const COIN_FACE = COIN_TURN[0]

/** The plate of a coin slot, 6 × 12: steel, lit on its top and left, the slot glowing red. */
export const SLOT: Sprite = [
  'MMMMMS',
  'MmmmmS',
  'MmqqmS',
  'MqrrqS',
  'MqrrqS',
  'MqrrqS',
  'MqrrqS',
  'MqrrqS',
  'MmqqmS',
  'MmmmmS',
  'MmmmmS',
  'SSSSSS',
]

/**
 * A coin slot laid out, in pixels: the plate on the left, the coin beside it, the credits
 * under both, centred. `top` and `left` of each part, and the whole box.
 */
export function slotLayout(text: string) {
  const slot = spriteSize(SLOT)
  const coin = spriteSize(COIN_FACE)
  const words = spriteSize(pixelText(text))
  const upper = Math.max(slot.h, coin.h)
  const w = Math.max(slot.w + 1 + coin.w, words.w)
  const x0 = Math.floor((w - (slot.w + 1 + coin.w)) / 2)
  return {
    w,
    h: upper + 1 + words.h,
    slot: { x: x0, y: 0 },
    coin: { x: x0 + slot.w + 1, y: Math.floor((upper - coin.h) / 2) },
    text: { x: Math.floor((w - words.w) / 2), y: upper + 1 },
  }
}

/**
 * A planet of the attract screen, `r` pixels in radius, lit from the top left: its light,
 * its colour, its shade (`l`, `a`, `d`); with rings, a band of `e` around it, behind it at
 * the top and before it at the bottom.
 */
export function planetSprite(r: number, ringed = false): Sprite {
  /** The ring: an ellipse tilted a little, as wide as the planet and nine tenths again, flat. */
  const across = ringed ? r * 1.9 : 0
  const flat = across * 0.3
  const w = 2 * Math.ceil(Math.max(r, across)) + 1
  const h = 2 * Math.ceil(Math.max(r, flat + 1)) + 1
  const cx = (w - 1) / 2
  const cy = (h - 1) / 2
  const rows: string[] = []
  for (let y = 0; y < h; y++) {
    let row = ''
    for (let x = 0; x < w; x++) {
      const dx = x - cx
      const dy = y - cy
      const tilted = dy - dx * 0.2
      const reach = ringed ? (dx / across) ** 2 + (tilted / flat) ** 2 : 0
      const onRing = ringed && reach >= 0.62 && reach <= 1.05
      const inDisc = dx * dx + dy * dy <= r * r + r * 0.4
      if (inDisc && !(onRing && tilted > 0)) {
        const light = (dx + dy) / r
        row += light < -0.75 ? 'l' : light < 0.55 ? 'a' : 'd'
      } else row += onRing ? 'e' : '.'
    }
    rows.push(row)
  }
  return rows
}

/** The planets' dim colours: the cards are read over them. */
export const PLANET_INKS: readonly Record<string, string>[] = [
  { l: '#6a5ab0', a: '#41347a', d: '#271f4c', e: '#5e4f96' },
  { l: '#2f7f86', a: '#1d5560', d: '#123640' },
  { l: '#8a4a52', a: '#5c2f3a', d: '#3a1c25' },
]

/**
 * The rounded neon of the table on the grid, around its line (`line`, in pixels): the
 * pink tube on it, one pixel wide, the cyan one two pixels out, each in its glow of
 * darker pixels; inside a band of rim (`rim`, between two rectangles), drawn first.
 */
export function neonFrame(
  line: CellRect,
  rim?: { outer: CellRect; inner: CellRect; ink: string },
): PixelRect[] {
  const ring = (k: number, ink: string) => bandRuns(grow(line, k + 1), grow(line, k), ink)
  return [
    ...(rim ? bandRuns(rim.outer, rim.inner, rim.ink) : []),
    ...ring(-4, '#3a1238'),
    ...ring(-3, ARCADE_INK.P),
    ...ring(-2, ARCADE_INK.p),
    ...ring(-1, ARCADE_INK.P),
    ...ring(0, '#2a1440'),
    ...ring(1, ARCADE_INK.C),
    ...ring(2, ARCADE_INK.c),
    ...ring(3, ARCADE_INK.C),
  ]
}

/** The colours a line of the score screen is written in: its ink and its glow. */
export type ScoreTone = Side['tone'] | 'pink' | 'cyan'
const LINE_INK: Record<ScoreTone, { x: string; h: string }> = {
  us: { x: ARCADE_INK.g, h: '#3a2a0e' },
  them: { x: ARCADE_INK.b, h: '#16283a' },
  player: { x: '#f5f3ff', h: '#2a2a4a' },
  pink: { x: ARCADE_INK.p, h: ARCADE_INK.P },
  cyan: { x: ARCADE_INK.c, h: ARCADE_INK.C },
}

/** A line of the score screen in the pixel font, in its glow; `large`, with twice the pixels. */
export function scoreLine(text: string, tone: ScoreTone, large: boolean) {
  const words = pixelText(text, 'x')
  return { sprite: halo(large ? scale2x(words) : words, 'h'), ink: LINE_INK[tone] }
}

/**
 * The box of the score screen, in pixels: as wide as its widest line ("INSERT COIN"), as
 * high as three lines whose glows share a row, whatever it shows.
 */
export function scoreScreenSize(large: boolean): { w: number; h: number } {
  const line = spriteSize(scoreLine('INSERT COIN', 'cyan', large).sprite)
  return { w: line.w, h: 3 * line.h - 2 }
}

/** Rectangles of pixels as SVG rectangles, each pixel one unit. */
export const svgRects = (rects: readonly PixelRect[], ink: Readonly<Record<string, string>> = ARCADE_INK) =>
  rects
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${ink[r.c] ?? r.c}"/>`)
    .join('')

/** A sprite placed at `(x, y)`, in SVG rectangles of one unit per pixel. */
const spriteAt = (sprite: Sprite, x: number, y: number, ink: Readonly<Record<string, string>> = ARCADE_INK) =>
  svgRects(
    mergeRuns(spriteRuns(sprite)).map((r) => ({ ...r, x: r.x + x, y: r.y + y })),
    ink,
  )

/** Stars: single pixels, a few doubled, at fixed places. */
const stars = (points: readonly [number, number, number][]) =>
  points
    .map(
      ([x, y, s]) =>
        `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#ffffff" opacity="${s > 1 ? 0.7 : 0.45}"/>`,
    )
    .join('')

/** An SVG of `w` × `h` pixels, crisp at any size. */
const pixelSvg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`

/** The size of the Arcade's back, in pixels: that of its cards (57 × 82, A7). */
export const BACK_SIZE = { w: 57, h: 82 }

/**
 * The Arcade's back: black glass, a pink neon frame and a cyan one, their corners in
 * steps, a few stars, the monster in the middle. 57 × 82 pixels, like the Arcade's cards:
 * its large shapes read on the smallest backs, those of the opponents on the phone.
 */
export const arcadeBackSvg = (): string =>
  pixelSvg(
    BACK_SIZE.w,
    BACK_SIZE.h,
    arcadeBackRects()
      .map(
        (r) =>
          `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.fill}"${r.opacity === 1 ? '' : ` opacity="${r.opacity}"`}/>`,
      )
      .join(''),
  )

/** A rectangle of pixels in its colour. */
export interface InkRect {
  x: number
  y: number
  w: number
  h: number
  fill: string
  opacity: number
}

const inked = (rects: readonly PixelRect[], ink: Readonly<Record<string, string>>, x = 0, y = 0): InkRect[] =>
  rects.map((r) => ({ x: r.x + x, y: r.y + y, w: r.w, h: r.h, fill: ink[r.c] ?? r.c, opacity: 1 }))

/** The Arcade back's pixels, in rectangles: drawn inline, they stay crisp at any size. */
export function arcadeBackRects(): InkRect[] {
  const { w, h } = BACK_SIZE
  const monster = MONSTER.large.idle
  const m = spriteSize(monster)
  const card: CellRect = { x: 0, y: 0, w, h, r: 5 }
  const line: CellRect = { x: 6, y: 6, w: w - 12, h: h - 12, r: 3 }
  const stars: [number, number, number][] = [
    [12, 13, 1],
    [44, 17, 2],
    [15, 66, 2],
    [41, 68, 1],
    [47, 42, 1],
    [9, 39, 1],
    [30, 12, 1],
    [28, 71, 1],
  ]
  return [
    ...inked(bandRuns(card, null, ARCADE_INK.n), ARCADE_INK),
    ...stars.map(([x, y, s]) => ({ x, y, w: s, h: s, fill: '#ffffff', opacity: s > 1 ? 0.7 : 0.45 })),
    ...inked(neonFrame(line), ARCADE_INK),
    ...inked(
      mergeRuns(spriteRuns(monster)),
      monsterInk('us', 0),
      Math.floor((w - m.w) / 2),
      Math.floor((h - m.h) / 2),
    ),
  ]
}

/** The size of the Arcade's thumbnail, in pixels: 5:3 like the pictures of the others. */
export const TILE_SIZE = { w: 100, h: 60 }

/**
 * The Arcade's thumbnail in the decor panel: the glass table and its stepped neon, the
 * score, a planet, and in the middle what stands on it, a coin slot and a monster, without
 * cards like the others. 100 × 60 pixels.
 */
export function arcadeTileSvg(): string {
  const { w, h } = TILE_SIZE
  const table: CellRect = { x: 3, y: 3, w: w - 6, h: h - 6, r: 8 }
  const line: CellRect = grow(table, -5)
  const slot = slotLayout('×07')
  const monster = MONSTER.large.idle
  const m = spriteSize(monster)
  const planet = planetSprite(4, true)
  const parts = [
    spriteAt(planet, 66, 10, PLANET_INKS[0]),
    spriteAt(SLOT, 26 + slot.slot.x, 30 + slot.slot.y),
    spriteAt(COIN_FACE, 26 + slot.coin.x, 30 + slot.coin.y),
    spriteAt(pixelText('×07', 'y'), 26 + slot.text.x, 30 + slot.text.y),
    spriteAt(monster, 50, 52 - m.h, monsterInk('us', 0)),
    spriteAt(pixelText('NOUS 0340', 'g'), 13, 12),
    spriteAt(pixelText('EUX 0260', 'b'), 13, 19),
  ]
  return pixelSvg(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="#05060f"/>` +
      svgRects(bandRuns(table, null, '#0b0c1a')) +
      svgRects(bandRuns(grow(table, -2), null, ARCADE_INK.n)) +
      stars([
        [30, 9, 1],
        [84, 40, 1],
        [57, 47, 1],
        [20, 44, 1],
        [46, 10, 1],
      ]) +
      svgRects(neonFrame(line)) +
      parts.join(''),
  )
}

/** An SVG as an address an image or a CSS background can show. */
export const svgUri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`
