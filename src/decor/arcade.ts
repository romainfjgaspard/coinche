/**
 * What lives on the Arcade's table (docs/DECOR.md), all of it on one grid of pixels
 * (`arcadePixel`): a coin slot in front of each player and the credits left, one spent at
 * every deal; a monster by it, in the colour of its side, who loses a life when its side
 * falls and jumps when it wins a trick; the points of a trick rising over its pile; the
 * score under the glass, on four digits, rolling up when it rises; a combo at the coinche;
 * the stars of the attract screen. Pure: the drawing is `ambiances/neon/`. Nothing here
 * moves while a card is played.
 */
import type { Box, Gathered, Side } from './tableScene'

/**
 * The size of the Arcade's pixel, in screen pixels: 3 on a PC in 1920 × 1080, following
 * the size of the screen (`u`) in whole pixels so that nothing is ever blurred, never
 * under 2; 2 on a phone and on the small tables. Everything the Arcade draws is on it,
 * its pixel font included.
 */
export function arcadePixel(shape: 'phone' | 'pc' | 'lobby' | 'swatch', u: number): number {
  return shape === 'pc' ? Math.max(2, Math.round(3 * u)) : 2
}

/**
 * The Arcade's pixel for a whole screen of `width` × `height`, as its table has it: on a
 * large screen, from the PC's unit (the narrower side against 1920 × 1080); 2 on a phone.
 * The game screen's pixel font follows it (`--ambiance-pixel`).
 */
export const screenPixel = (width: number, height: number, large: boolean): number =>
  large ? arcadePixel('pc', Math.min(width / 1920, height / 1080)) : arcadePixel('phone', 1)

/** A length put on the grid: the nearest whole number of pixels of `pixel`. */
export const snap = (length: number, pixel: number): number => Math.round(length / pixel) * pixel

/**
 * Keyframes that move a thing through `points` (in pixels of the grid, from where it
 * stands) one whole pixel at a time: each leg in as many steps as it has pixels, timed by
 * its length, so that nothing ever stands between two pixels of the grid.
 */
export function pixelPath(points: readonly (readonly [number, number])[], pixel: number): Keyframe[] {
  const legs = points
    .slice(1)
    .map((p, i) => Math.max(Math.abs(p[0] - points[i][0]), Math.abs(p[1] - points[i][1])))
  const total = legs.reduce((a, b) => a + b, 0) || 1
  let done = 0
  return points.map(([x, y], i) => {
    const frame: Keyframe = { transform: `translate(${x * pixel}px, ${y * pixel}px)`, offset: done / total }
    if (i < legs.length) {
      frame.easing = `steps(${Math.max(1, legs[i])}, end)`
      done += legs[i]
    }
    return frame
  })
}

/** A hop of `cells` pixels of the grid, up and down. */
export const hopFrames = (cells: number, pixel: number): Keyframe[] =>
  pixelPath(
    [
      [0, 0],
      [0, -cells],
      [0, 0],
    ],
    pixel,
  )

/**
 * Where a sprite of `w` × `h` pixels of the grid stands in a free place: centred, on the
 * grid, and inside the place; null when it does not fit, or the place reaches out of the
 * surface: then it is not laid (a smaller one may be tried).
 */
export function placeOnGrid(box: Box, w: number, h: number, pixel: number): { x: number; y: number } | null {
  if (box.x < 0 || box.y < 0) return null
  const axis = (start: number, room: number, length: number) => {
    const lo = Math.ceil(start / pixel) * pixel
    const hi = Math.floor((start + room - length * pixel) / pixel) * pixel
    return hi < lo ? null : Math.min(hi, Math.max(lo, snap(start + (room - length * pixel) / 2, pixel)))
  }
  const x = axis(box.x, box.w, w)
  const y = axis(box.y, box.h, h)
  return x === null || y === null ? null : { x, y }
}

/** A free place cut down to the inside of the neon frame, `inset` from each edge of the glass. */
export function insideFrame(box: Box, glass: { w: number; h: number }, inset: number): Box {
  const x = Math.max(box.x, inset)
  const y = Math.max(box.y, inset)
  const w = Math.max(0, Math.min(box.x + box.w, glass.w - inset) - x)
  const h = Math.max(0, Math.min(box.y + box.h, glass.h - inset) - y)
  return { x, y, w, h }
}

/**
 * Two sprites side by side in a free place, `gap` pixels of the grid apart, standing on
 * the same line, centred together on the grid (`placeOnGrid`); null when they do not fit.
 */
export function pairOnGrid(
  box: Box,
  first: { w: number; h: number },
  second: { w: number; h: number },
  gap: number,
  pixel: number,
): { first: { x: number; y: number }; second: { x: number; y: number } } | null {
  const h = Math.max(first.h, second.h)
  const at = placeOnGrid(box, first.w + gap + second.w, h, pixel)
  if (!at) return null
  return {
    first: { x: at.x, y: at.y + (h - first.h) * pixel },
    second: { x: at.x + (first.w + gap) * pixel, y: at.y + (h - second.h) * pixel },
  }
}

/** The credits left by a coin slot, on two figures: "×07". */
export const coinText = (coins: number): string => `×${String(Math.max(0, coins)).padStart(2, '0')}`

/** A line of the points that rise over a pile, in the colour of a side. */
export interface RisingLine {
  text: string
  tone: Side['tone']
}

/**
 * What rises over the pile a trick lands on: its worth ("+25") in the colour of the side
 * it scores for, and "BELOTE !" in that of the side whose belote it completes.
 */
export function risingLines(trick: Gathered, sides: readonly Pick<Side, 'tone'>[]): RisingLine[] {
  const lines: RisingLine[] = [{ text: `+${trick.points}`, tone: sides[trick.side].tone }]
  if (trick.belote !== null) lines.push({ text: 'BELOTE !', tone: sides[trick.belote].tone })
  return lines
}

/**
 * A trick gathered while the screen watches: one more in the same deal, or the first of a
 * new one; never the same trick seen again, nor a deal that starts without one.
 */
export function gatherSeen(
  before: Pick<Gathered, 'count' | 'dealNumber'> | null,
  now: Pick<Gathered, 'count' | 'dealNumber'> | null,
): boolean {
  if (!now) return false
  return !before || now.dealNumber !== before.dealNumber || now.count > before.count
}

/** The coins in front of each player when the game starts. */
export const COINS_AT_START = 10
/** The monster's lives at the start of a game. */
export const MAX_LIVES = 3

/** A coin spent at every deal after the first; the last one is kept, however long the game. */
export function coinsLeft(dealNumber: number): number {
  return Math.max(1, COINS_AT_START - Math.max(0, dealNumber - 1))
}

/** The monster's lives, after this many falls of a taker in the game. */
export function livesLeft(falls: number): number {
  return Math.max(0, MAX_LIVES - falls)
}

/** A score as an arcade screen writes it: four digits at least. */
export function scoreText(score: number): string {
  return String(Math.max(0, Math.round(score))).padStart(4, '0')
}

/** The score on its way from `from` to `to`, at `t` (0 to 1) of the roll, in whole points. */
export function rollScore(from: number, to: number, t: number): number {
  const k = Math.min(1, Math.max(0, t))
  return Math.round(from + (to - from) * k)
}

/** What lights up under the glass at the coinche (×2) and the surcoinche (×4). */
export function comboOf(multiplier: 1 | 2 | 4): string | null {
  return multiplier === 4 ? '×4 COMBO' : multiplier === 2 ? '×2' : null
}

/** A name on a high score table: its first three letters, in capitals, without accents. */
export function initialsOf(name: string): string {
  const letters = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z]/gi, '')
    .toUpperCase()
  return letters.slice(0, 3) || '???'
}

/**
 * A deal that starts while the screen watches: not the one found on opening the table,
 * nor the first deal of the next game.
 */
export function newDealSeen(before: number | null, now: number): boolean {
  return before !== null && now > before
}

export interface Star {
  /** Its place on the surface, 0 to 1 across and down. */
  x: number
  y: number
  /** In pixels of the attract screen: most are dim specks, a few a little brighter. */
  size: 1 | 2
}

/** The stars of the attract screen, the same on every screen. */
export function starField(count: number): Star[] {
  let seed = 0x2f6b
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  return Array.from({ length: count }, () => {
    const x = next()
    const y = next()
    return { x, y, size: next() < 0.22 ? 2 : 1 }
  })
}
