/**
 * What lives on the Jungle's table (docs/DECOR.md): a coconut in front of each player,
 * its milk going down at every deal, emptied at once by the taker who falls, fresh ones
 * brought to the losers at the end of the game; a parrot perched on the edge, landing in
 * front of the winners; the score painted on a sign, its figures painted again when they
 * change; a tropical shower now and then, at the same moment on every screen; the leaves
 * leaning in from the edges of the screen; the light coming through them. Pure: the
 * drawing is `ambiances/jungle/`. Nothing here moves while a card is played: the levels
 * change with the deal and its count only, the shower with the clock.
 */
import { type Margin, type Seat, type Side, type TableFacts, sideOfSeat } from './tableScene'

/** The last sip, left in the coconut however long the game. */
export const MILK_FLOOR = 0.1

/** How much each seat drinks per deal: everyone at a pace of their own. */
const PACES = [0.07, 0.083, 0.064, 0.077] as const

/** The level of the milk in the coconut of a seat (0 to 1), full before the first deal and at it. */
export function coconutLevel(dealNumber: number, seat: number): number {
  const pace = PACES[((seat % PACES.length) + PACES.length) % PACES.length]
  const drunk = Math.max(0, dealNumber - 1) * pace
  return Math.max(MILK_FLOOR, Math.round((1 - drunk) * 1000) / 1000)
}

/**
 * How a coconut comes to its level: `sip`, the slow going down of the game; `downed`,
 * emptied at once by the taker who falls; `fresh`, a new one brought to a loser of the
 * game, their round.
 */
export type Serve = 'sip' | 'downed' | 'fresh'

/** The coconut in front of a player (their place around the table and their seat). */
export function coconutOf(
  facts: TableFacts,
  player: { seat: Seat; index: number },
): { level: number; pour: Serve } {
  if (
    facts.phase === 'finished' &&
    facts.winners.length &&
    !facts.winners.includes(sideOfSeat(facts, player.seat))
  )
    return { level: 1, pour: 'fresh' }
  const counted = facts.phase === 'scoring' || facts.phase === 'finished'
  const stake = facts.stake
  if (counted && stake && stake.taker === player.seat && facts.dealWinner !== null)
    if (facts.dealWinner !== sideOfSeat(facts, stake.taker)) return { level: 0, pour: 'downed' }
  return { level: coconutLevel(facts.dealNumber, player.index), pour: 'sip' }
}

/**
 * The milk seen from above, in the round bowl of the coconut: the radius of its surface,
 * in fractions of the bowl's (narrower as it goes down), and how deep it lies (0 at the
 * rim, 1 at the bottom), which darkens it.
 */
export function milkSurface(level: number): { radius: number; depth: number } {
  const l = Math.min(1, Math.max(0, level))
  const depth = 1 - l
  return { radius: Math.sqrt(1 - depth * depth), depth }
}

/**
 * Where the parrot lands at the end of the game: in front of the winners, mine first (each
 * seat of the winning side, around the table from mine); empty while the game goes on,
 * when it stays on its perch.
 */
export function parrotLandings(facts: TableFacts): Seat[] {
  if (facts.phase !== 'finished') return []
  return facts.seats.filter((s) => facts.winners.includes(sideOfSeat(facts, s.seat))).map((s) => s.seat)
}

/** A line of the painted sign. */
export interface SignLine {
  label: string
  figure: string
  tone: Side['tone']
}

/** The longest name the sign holds; a longer one is cut, with a full stop. */
const SIGN_LABEL = 8

/** The sign's lines: each side, its score; a long name of the enculette cut to fit. */
export function signLines(sides: readonly Side[]): SignLine[] {
  return sides.map((s) => ({
    label: s.label.length > SIGN_LABEL ? `${s.label.slice(0, SIGN_LABEL - 1)}.` : s.label,
    figure: String(s.score),
    tone: s.tone,
  }))
}

/** The figures painted again: those that changed under the screen's eyes, never on opening. */
export function repainted(before: readonly number[] | null, now: readonly number[]): boolean[] {
  return now.map((score, i) => before !== null && before[i] !== score)
}

/** A shower every period, for a while: the same moment on every screen, by the clock. */
export const SHOWER_PERIOD_MS = 6 * 60_000
export const SHOWER_MS = 30_000
/** The shower comes and goes over this long. */
export const SHOWER_FADE_MS = 4_000

const phaseOf = (nowMs: number) => ((nowMs % SHOWER_PERIOD_MS) + SHOWER_PERIOD_MS) % SHOWER_PERIOD_MS

/** Whether it rains at this time, and how hard (0 to 1, rising and falling over the fade). */
export function showerAt(nowMs: number): { raining: boolean; strength: number } {
  const t = phaseOf(nowMs)
  if (t >= SHOWER_MS) return { raining: false, strength: 0 }
  return { raining: true, strength: Math.min(1, t / SHOWER_FADE_MS, (SHOWER_MS - t) / SHOWER_FADE_MS) }
}

/** How long until the shower starts, or stops. */
export function nextWeatherChange(nowMs: number): number {
  const t = phaseOf(nowMs)
  return t < SHOWER_MS ? SHOWER_MS - t : SHOWER_PERIOD_MS - t
}

export type LeafKind = 'monstera' | 'palm' | 'banana'
const LEAVES: readonly LeafKind[] = ['monstera', 'palm', 'banana']
/** A leaf's picture: two thirds as wide as it is long, its stem at the bottom. */
const LEAF_ASPECT = 2 / 3
/** How much of a leaf lies off the screen, behind its stem's corner. */
const OVERHANG = 0.16

export interface LeafPlace {
  kind: LeafKind
  /** Its turn about its stem, in degrees, clockwise from its tip up. */
  angle: number
  /** From stem to tip, and across, in pixels. */
  length: number
  width: number
  /** The foot of its stem, in its margin's frame: off the screen. */
  stem: { x: number; y: number }
  margin: Margin
}

/**
 * Where a leaf's stem stands, in its margin's frame, which way its tip points (a unit
 * vector into the screen, along the margin from its corner to the opposite one), and which
 * of the margin's sides it must keep within: those that do not run along the screen's edge.
 */
function leafFrame(margin: Margin): {
  anchor: { x: number; y: number }
  d: { x: number; y: number }
  keep: { maxX?: number; minX?: number; maxY?: number; minY?: number }
} {
  const { w, h } = margin.box
  const phi = Math.atan2(h, w)
  const c = Math.cos(phi)
  const s = Math.sin(phi)
  switch (margin.from) {
    case 'top-left':
      return { anchor: { x: 0, y: 0 }, d: { x: c, y: s }, keep: { maxX: w, maxY: h } }
    case 'top-right':
      return { anchor: { x: w, y: 0 }, d: { x: -c, y: s }, keep: { minX: 0, maxY: h } }
    case 'bottom-left':
      return { anchor: { x: 0, y: h }, d: { x: c, y: -s }, keep: { maxX: w, minY: 0 } }
    case 'bottom-right':
      return { anchor: { x: w, y: h }, d: { x: -c, y: -s }, keep: { minX: 0, minY: 0 } }
    case 'left':
      return { anchor: { x: 0, y: h / 2 }, d: { x: 1, y: 0 }, keep: { maxX: w, minY: 0, maxY: h } }
    case 'right':
      return { anchor: { x: w, y: h / 2 }, d: { x: -1, y: 0 }, keep: { minX: 0, minY: 0, maxY: h } }
  }
}

/**
 * A leaf in each margin, the three leaves in turn, each leaning in from off the screen along
 * its margin: as long as `wished`, shorter where its box, turned, would leave the margin
 * (but for what lies off the screen).
 */
export function leafLayout(margins: readonly Margin[], wished: number): LeafPlace[] {
  return margins.map((margin, i) => {
    const { anchor, d, keep } = leafFrame(margin)
    const n = { x: -d.y, y: d.x }
    /** The corners of a leaf one pixel long, from its anchor: its stem pushed off the screen. */
    const unit = [0, 1].flatMap((t) =>
      [-1, 1].map((side) => ({
        x: (t - OVERHANG) * d.x + (side * LEAF_ASPECT * n.x) / 2,
        y: (t - OVERHANG) * d.y + (side * LEAF_ASPECT * n.y) / 2,
      })),
    )
    let length = wished
    const bound = (k: number, room: number) => {
      if (k > 1e-9) length = Math.min(length, room / k)
    }
    for (const p of unit) {
      if (keep.maxX !== undefined) bound(p.x, keep.maxX - anchor.x)
      if (keep.minX !== undefined) bound(-p.x, anchor.x - keep.minX)
      if (keep.maxY !== undefined) bound(p.y, keep.maxY - anchor.y)
      if (keep.minY !== undefined) bound(-p.y, anchor.y - keep.minY)
    }
    const angle = (Math.atan2(d.x, -d.y) * 180) / Math.PI
    return {
      kind: LEAVES[i % LEAVES.length],
      angle: Math.round(angle * 1000) / 1000,
      length,
      width: length * LEAF_ASPECT,
      stem: { x: anchor.x - OVERHANG * length * d.x, y: anchor.y - OVERHANG * length * d.y },
      margin,
    }
  })
}

/** A seeded sequence between 0 and 1: the same on every screen. */
function sequence(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

export interface RainDrop {
  /** Across its box, 0 to 1. */
  x: number
  /** When it first falls, and how long it takes, in milliseconds. */
  delay: number
  duration: number
}

/** The drops of the shower, the same on every screen. */
export function rainDrops(count: number): RainDrop[] {
  const next = sequence(0x51a7)
  return Array.from({ length: count }, () => ({
    x: next(),
    delay: Math.round(next() * 1400),
    duration: Math.round(520 + next() * 380),
  }))
}

export interface Dapple {
  /** Its centre on the cloth, 0 to 1 across and down. */
  x: number
  y: number
  /** Its size, in fractions of the cloth's longer side. */
  size: number
}

/** The spots of sunlight coming through the leaves onto the cloth, the same on every screen. */
export function dappleSpots(count: number): Dapple[] {
  const next = sequence(0x2d11)
  return Array.from({ length: count }, () => ({
    x: Math.round(next() * 1000) / 1000,
    y: Math.round(next() * 1000) / 1000,
    size: Math.round((0.08 + next() * 0.14) * 1000) / 1000,
  }))
}
