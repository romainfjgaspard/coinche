/**
 * The coinche's strike on the table (docs/DECOR.md): its timing, shared by what is seen
 * (the fist, the jolt of the table, the stamp, the ambiance's reaction) and what is heard
 * (the strike, at each impact); where the fist lands and where the stamp is printed. Pure.
 */

import type { Seat, TableSpots } from './tableScene'

export type StrikeKind = 'coinche' | 'surcoinche'

/** When the fist hits the table, in milliseconds from the start: once, or twice. */
const IMPACTS: Record<StrikeKind, readonly number[]> = {
  coinche: [200],
  surcoinche: [200, 540],
}
/** How long the whole strike lasts, the stamp fading out last. */
const DURATIONS: Record<StrikeKind, number> = { coinche: 1100, surcoinche: 1400 }

export const impactsOf = (kind: StrikeKind): readonly number[] => IMPACTS[kind]
export const durationOf = (kind: StrikeKind): number => DURATIONS[kind]

/** A point on the surface of the table, in pixels from its top left corner. */
export interface Point {
  x: number
  y: number
}
interface Size {
  w: number
  h: number
}

/** Where the fist lands, with no place in front of the one who struck. */
const NEAR_EDGE: Record<Seat, (s: Size) => Point> = {
  me: (s) => ({ x: s.w * 0.5, y: s.h * 0.85 }),
  top: (s) => ({ x: s.w * 0.5, y: s.h * 0.12 }),
  left: (s) => ({ x: s.w * 0.1, y: s.h * 0.5 }),
  right: (s) => ({ x: s.w * 0.9, y: s.h * 0.5 }),
}

const round = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) })

/**
 * Beside a player's place, where the fist lands: towards the middle of the table beside
 * mine and towards the felt below my partner's, above the places of the two on my sides,
 * whose names and bids stand below them.
 */
const BESIDE: Record<Seat, Point> = {
  me: { x: 1, y: 0 },
  top: { x: 0, y: 1 },
  left: { x: 0, y: -1 },
  right: { x: 0, y: -1 },
}

/**
 * Where the fist lands: in front of the one who struck, beside their place on the table
 * (their glass, their chips), `clearance` pixels off it, so that what stands there is
 * seen reacting; near their edge when they have no place.
 */
export function fistImpact(spots: TableSpots, seat: Seat, surface: Size, clearance: number): Point {
  const box = spots.seats[seat]
  if (!box) return round(NEAR_EDGE[seat](surface))
  const center = { x: box.x + box.w / 2, y: box.y + box.h / 2 }
  const side = BESIDE[seat]
  /** My place may stand right of the middle: towards the middle is then to the left. */
  const flip = center.x > surface.w / 2 ? -1 : 1
  return round({
    x: center.x + flip * side.x * (box.w / 2 + clearance),
    y: center.y + side.y * (box.h / 2 + clearance),
  })
}

/** The edge the fist comes in from, the nearest to where it lands: a direction away from it. */
export function approachFrom(point: Point, surface: Size): Point {
  const edges = [
    { d: point.x, dir: { x: -1, y: 0 } },
    { d: surface.w - point.x, dir: { x: 1, y: 0 } },
    { d: point.y, dir: { x: 0, y: -1 } },
    { d: surface.h - point.y, dir: { x: 0, y: 1 } },
  ]
  return edges.reduce((nearest, e) => (e.d < nearest.d ? e : nearest)).dir
}

/** Keeps the whole stamp this far inside the table. */
const STAMP_MARGIN = 12

/**
 * The middle of the stamp: next to the contract, where the stake is laid, or in the upper
 * middle of the table; always wholly on it.
 */
export function stampCenter(spots: TableSpots, surface: Size, stamp: Size): Point {
  const pot = spots.pot
  const wished = pot
    ? { x: pot.x + pot.w / 2, y: pot.y + pot.h / 2 }
    : { x: surface.w / 2, y: surface.h * 0.3 }
  const clamp = (v: number, half: number, size: number) =>
    Math.min(Math.max(v, STAMP_MARGIN + half), size - STAMP_MARGIN - half)
  return round({ x: clamp(wished.x, stamp.w / 2, surface.w), y: clamp(wished.y, stamp.h / 2, surface.h) })
}
