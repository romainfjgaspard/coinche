/**
 * What lives on the Jungle's table (docs/DECOR.md): a coconut in front of each player,
 * its milk going down at every deal, emptied at once by the taker who falls, fresh ones
 * brought to the losers at the end of the game; a parrot perched on the edge, landing in
 * front of the winners; the score painted on a sign, its figures painted again when they
 * change; the leaves leaning in from the edges of the screen; the light coming through
 * them. Pure: the drawing is `ambiances/jungle/`. Nothing here moves while a card is
 * played: the levels change with the deal and its count only.
 */
import {
  type BoxSide,
  type Margin,
  type Seat,
  type Side,
  type TableFacts,
  openSides,
  sideOfSeat,
} from './tableScene'
import type { AmbianceTable } from './ambiances/kit'
import { JUNGLE_BAMBOO } from './pictures'

/**
 * The Jungle's PC table: square, its rail a cane of bamboo as thick as the Poker's padding
 * (chosen by Romain over a thinner one, 07/12/2026): 8 out into the room, 12 in over the
 * cloth, its stitching drawn in by as much, the blocks on the cloth where they were.
 */
export const JUNGLE_TABLE: AmbianceTable = {
  corner: 0,
  blockInset: 0,
  rail: { outward: 8, inward: 12 },
  stitch: 18,
}

/** The parrot's pictures: its feet at this fraction of their height. */
export const PARROT_FEET = 0.47

/**
 * Where the parrot perches on the PC's rail while the game goes on, as on ChatGPT's style
 * board: on the right cane, its feet on the foot of the knot of the top right corner, where
 * no leaf, fruit nor text goes; `width` wide, half as high again, narrower if its tail would
 * reach `floor` (the top of what stands under it, the coconut on the right). From the
 * cloth's right edge (`right`, as in CSS) and its top, given today's rim and the rail
 * (`pcRail`).
 */
export function parrotPerch(
  rim: number,
  rail: { outward: number; thickness: number },
  wished: number,
  floor = Infinity,
): { right: number; top: number; width: number; height: number } {
  const centre = rim + rail.outward - rail.thickness / 2
  const outer = -(rim + rail.outward)
  const feet = outer + (JUNGLE_BAMBOO.knot.top + JUNGLE_BAMBOO.knot.height) * rail.thickness
  const width = Math.min(wished, (floor - feet) / ((1 - PARROT_FEET) * 1.5))
  const height = width * 1.5
  return { right: -centre - width / 2, top: feet - PARROT_FEET * height, width, height }
}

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

export type LeafKind = 'monstera' | 'palm' | 'banana' | 'heliconia'
const LEAVES: readonly LeafKind[] = ['monstera', 'palm', 'banana']
/** A leaf's picture: two thirds as wide as it is long, its stem at the bottom. */
const LEAF_ASPECT = 2 / 3
/** How much of a leaf lies off the screen, behind the edge it leans in from. */
const OVERHANG = 0.16

export interface LeafPlace {
  kind: LeafKind
  /** Its turn about its stem, in degrees, clockwise from its tip up. */
  angle: number
  /** From stem to tip, and across, in pixels. */
  length: number
  width: number
  /** The point of its margin's edge it leans in from, in its margin's frame. */
  at: { x: number; y: number }
  /** The foot of its stem, in its margin's frame: past that edge, off the screen. */
  stem: { x: number; y: number }
  margin: Margin
}

/** A leaf of a group: off the group's place along its edge, off its way in, its share of the length. */
export interface GroupLeaf {
  /** Along the edge, away from the corner it is counted from, in steps. */
  shift: number
  /** Off the group's way into the screen, in degrees, clockwise (mirrored from the other end). */
  turn: number
  /** Its share of the wished length. */
  reach: number
}

/**
 * How the leaves stand along the edges of the room: in small groups, one in each corner,
 * between its edges (`corner`), and others along the edges, one every `step` pixels, each
 * the next of `groups` in turn. A group's last leaf is drawn over the others.
 */
export interface LeafRhythm {
  step: number
  corner: readonly GroupLeaf[]
  groups: readonly (readonly GroupLeaf[])[]
  /**
   * How far the groups along an edge lean along it, in degrees, one way then the other in
   * turn: a group under the header, where the room is shallow, grows longer lying down.
   */
  lean?: number
}

/**
 * The leaves of the PC's room, in units of the layout (1 in 1920 × 1080) for `step`: as on
 * ChatGPT's style board, small groups in rhythm, a tuft of three then a pair of smaller
 * leaves, in turn, leaning one way then the other (chosen by Romain, 07/12/2026).
 */
export const LEAF_RHYTHM: LeafRhythm = {
  step: 230,
  corner: [
    { shift: 0, turn: -24, reach: 0.8 },
    { shift: 0, turn: 24, reach: 0.75 },
    { shift: 0, turn: 0, reach: 1.05 },
  ],
  groups: [
    [
      { shift: -0.1, turn: -22, reach: 0.75 },
      { shift: 0.1, turn: 20, reach: 0.7 },
      { shift: 0, turn: 0, reach: 0.95 },
    ],
    [
      { shift: -0.06, turn: -14, reach: 0.5 },
      { shift: 0.06, turn: 16, reach: 0.58 },
    ],
  ],
  lean: 55,
}

type Point = { x: number; y: number }
/** A unit vector, `deg` degrees clockwise from up. */
const heading = (deg: number): Point => {
  const a = (deg * Math.PI) / 180
  return { x: Math.sin(a), y: -Math.cos(a) }
}

/**
 * A leaf to lay: where it leans in from, which way (into the screen), its share of the
 * wished length, the sides of its margin's box it leans in across (past which it may go),
 * and whether it is the heliconia.
 */
interface Station {
  at: Point
  angle: number
  reach: number
  across: readonly BoxSide[]
  heliconia: boolean
}

/** The edges of a margin the leaves lean in from, each with the way into the screen. */
const EDGE_IN: Record<BoxSide, number> = { bottom: 0, left: 90, top: 180, right: -90 }

/**
 * The leaves of a margin: in a corner, a group between its two edges, then along each of
 * them a group a step apart from the corner, while a step's half is left before the
 * margin's end; on a side, groups spread evenly along it, a step or so apart. The groups
 * counted from the right or the bottom end are mirrored; the heliconia is the last leaf of
 * the group beside a corner at the foot of the room.
 */
function stations(margin: Margin, rhythm: LeafRhythm): Station[] {
  const { w, h } = margin.box
  /** A point along an edge, `t` from its start (the left or the top end). */
  const on = (edge: BoxSide, t: number): Point =>
    edge === 'top'
      ? { x: t, y: 0 }
      : edge === 'bottom'
        ? { x: t, y: h }
        : { x: edge === 'left' ? 0 : w, y: t }
  const group = (
    at: (shift: number) => Point,
    angle: number,
    leaves: readonly GroupLeaf[],
    mirror: number,
    across: readonly BoxSide[],
    heliconia: boolean,
  ): Station[] =>
    leaves.map((g, k) => ({
      at: at(g.shift * rhythm.step * mirror),
      angle: angle + g.turn * mirror,
      reach: g.reach,
      across,
      heliconia: heliconia && k === leaves.length - 1,
    }))
  /** The groups along an edge, at `ts` from its start, counted from its end when `mirror` is -1. */
  const along = (edge: BoxSide, ts: number[], mirror: number, foot: boolean): Station[] =>
    ts.flatMap((t, i) =>
      group(
        (shift) => on(edge, t + shift),
        EDGE_IN[edge] + (rhythm.lean ?? 0) * (i % 2 ? -1 : 1) * mirror,
        rhythm.groups[i % rhythm.groups.length],
        mirror,
        [edge],
        foot && i === 0,
      ),
    )
  const from = margin.from
  if (from === 'top' || from === 'bottom' || from === 'left' || from === 'right') {
    const length = from === 'top' || from === 'bottom' ? w : h
    const n = Math.max(1, Math.floor(length / rhythm.step))
    return along(
      from,
      Array.from({ length: n }, (_, i) => ((i + 0.5) * length) / n),
      1,
      false,
    )
  }
  const [vertical, horizontal] = from.split('-') as ['top' | 'bottom', 'left' | 'right']
  /** Distances from the corner along an edge `length` long, a step apart, from its start or its end. */
  const fromCorner = (length: number, atEnd: boolean) => {
    const ts: number[] = []
    for (let t = rhythm.step; t <= length - rhythm.step / 2; t += rhythm.step) ts.push(atEnd ? length - t : t)
    return ts
  }
  const right = horizontal === 'right'
  const bottom = vertical === 'bottom'
  const corner = on(vertical, right ? w : 0)
  const diagonal = (EDGE_IN[vertical] + EDGE_IN[horizontal]) / 2 + (!bottom && right ? 180 : 0)
  return [
    ...group(() => corner, diagonal, rhythm.corner, right ? -1 : 1, [vertical, horizontal], false),
    ...along(vertical, fromCorner(w, right), right ? -1 : 1, bottom),
    ...along(horizontal, fromCorner(h, bottom), bottom ? -1 : 1, false),
  ]
}

/**
 * The leaves along the edges of the room, leaning in from off the screen, as on ChatGPT's
 * style board: in each margin, small groups of leaves in rhythm (`LeafRhythm`), one in its
 * corner, between its edges, others along them; the three kinds in turn, from one leaf to
 * the next, and a heliconia beside each corner at the foot of the room. Each leaf is as
 * long as its share of `wished`, shorter where its box, turned, would leave the margin: it
 * may go only past the edge it leans in from and the sides of the margin that are the
 * screen's own.
 */
export function leafLayout(margins: readonly Margin[], wished: number, rhythm: LeafRhythm): LeafPlace[] {
  let turnOfKind = 0
  return margins.flatMap((margin) => {
    const { w, h } = margin.box
    const open = openSides(margin)
    return stations(margin, rhythm).map((station) => {
      const d = heading(station.angle)
      const n = { x: -d.y, y: d.x }
      const free = (side: BoxSide) => open.includes(side) || station.across.includes(side)
      /** The corners of a leaf one pixel long, from where it leans in: its stem pushed off the screen. */
      const unit = [0, 1].flatMap((k) =>
        [-1, 1].map((side) => ({
          x: (k - OVERHANG) * d.x + (side * LEAF_ASPECT * n.x) / 2,
          y: (k - OVERHANG) * d.y + (side * LEAF_ASPECT * n.y) / 2,
        })),
      )
      let length = wished * station.reach
      const bound = (k: number, room: number) => {
        if (k > 1e-9) length = Math.min(length, room / k)
      }
      const { at } = station
      for (const p of unit) {
        if (!free('right')) bound(p.x, w - at.x)
        if (!free('left')) bound(-p.x, at.x)
        if (!free('bottom')) bound(p.y, h - at.y)
        if (!free('top')) bound(-p.y, at.y)
      }
      const angle = (((station.angle % 360) + 540) % 360) - 180
      const kind = station.heliconia ? 'heliconia' : LEAVES[turnOfKind++ % LEAVES.length]
      return {
        kind,
        angle: Math.round(angle * 1000) / 1000,
        length: Math.max(0, length),
        width: Math.max(0, length) * LEAF_ASPECT,
        at,
        stem: { x: at.x - OVERHANG * length * d.x, y: at.y - OVERHANG * length * d.y },
        margin,
      }
    })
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
