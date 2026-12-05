/**
 * What lives on the Arcade's table (docs/DECOR.md): a pile of arcade coins in front of
 * each player, one spent at every deal; a little pixel monster on the edge, who loses a
 * life at every fall of a taker; the score under the glass, on four digits, rolling up
 * when it rises; a combo at the coinche; the stars of the attract screen. Pure: the
 * drawing is `ambiances/neon/`. Nothing here moves while a card is played.
 */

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
