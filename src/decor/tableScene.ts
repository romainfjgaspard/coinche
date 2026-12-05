/**
 * What an ambiance's objects need to know about the table (docs/DECOR.md), apart from
 * where they may stand: the facts of the game, seen from my seat. Each table builds them
 * (the coinche's, the enculette's) and hands them to its surface with the free places of
 * its own layout; the objects only draw. Pure.
 */
import type { BiddingState } from '../game/bidding'
import { type PlayerId, type Seating, seatOf } from '../game/players'
import { initialsOf } from './arcade'
import { stakeOf } from './poker'

/** A place around the table, seen from my seat. */
export type Seat = 'me' | 'left' | 'top' | 'right'

/** A box on the surface, in pixels from its top left corner. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The free places of a table's layout, where no card, trick, button or text ever goes:
 * an object stands in one of them, or not at all. Places of different kinds may overlap
 * (the sides' and the board's): an ambiance lays its objects in places that do not.
 */
export interface TableSpots {
  /** The scale of the layout: 1 on the phone, the PC layout's `u` (1 in 1920 × 1080). */
  unit: number
  /** In front of each player seated, on the table (a glass, a stack of chips). */
  seats: Partial<Record<Seat, Box>>
  /** The score of each side of the coinche: mine, then theirs. */
  sides: Box[]
  /** Where a single score for everyone stands (a slate). */
  board: Box | null
  /** Next to the contract: where the stake is laid. */
  pot: Box | null
  /** Other free places, the roomiest first (an ashtray, a slate). */
  free: Box[]
}

export type TablePhase = 'lobby' | 'bidding' | 'playing' | 'scoring' | 'finished'

export interface Side {
  label: string
  /** Mine and theirs at the coinche, each player at the enculette. */
  tone: 'us' | 'them' | 'player'
  score: number
  /** The seat of the player, at the enculette; a side of the coinche has two. */
  seat: Seat | null
  /** Its players' initials, as a high score table signs them: mine or the left one's first. */
  initials: string
}

export interface TableFacts {
  players: 3 | 4
  phase: TablePhase
  dealNumber: number
  /** Each player's place, from mine, with their seat at the table (what differs per player). */
  seats: { seat: Seat; index: number }[]
  sides: Side[]
  /** The stake of the deal, once the contract falls or is coinched. */
  stake: { value: number; multiplier: 1 | 2 | 4; taker: Seat } | null
  /** Once the deal is counted, the side (index in `sides`) that scored the stake. */
  dealWinner: number | null
  /** Once the game is over, the sides (indexes in `sides`) that won it. */
  winners: number[]
  /** The deals of the game whose taker fell, so far: none at the enculette. */
  falls: number
}

/** What a surface hands to its ambiance's objects. */
export interface AmbianceScene {
  spots: TableSpots
  facts: TableFacts
}

const AROUND: readonly Seat[] = ['me', 'left', 'top', 'right']

export function coincheFacts(input: {
  phase: TablePhase
  dealNumber: number
  scores: [number, number]
  seating: Seating
  me: PlayerId
  bidding: BiddingState | null
  /** The points of the deal just counted, by team. */
  dealScores: [number, number] | null
  /** The team that won the game, once it is over. */
  winner: 0 | 1 | null
  /** The deals of the game whose taker fell, so far. */
  falls?: number
  /** The players' names; a player without one is signed by their id. */
  names?: Readonly<Partial<Record<PlayerId, string>>>
}): TableFacts {
  const { seating } = input
  const mine = seatOf(input.me, seating)
  const myTeam = mine % 2
  const seatOfPlayer = (p: PlayerId): Seat => AROUND[(seatOf(p, seating) - mine + 4) % 4]
  const at = (offset: number) => seating[(mine + offset) % 4]
  const sign = (...players: PlayerId[]) => players.map((p) => initialsOf(input.names?.[p] ?? p)).join(' ')
  const stake = input.bidding && input.phase !== 'lobby' ? stakeOf(input.bidding) : null
  const scored = input.dealScores
  return {
    players: 4,
    phase: input.phase,
    dealNumber: input.dealNumber,
    seats: AROUND.map((seat, i) => ({ seat, index: (mine + i) % 4 })),
    sides: [
      { label: 'Nous', tone: 'us', score: input.scores[myTeam], seat: null, initials: sign(at(0), at(2)) },
      {
        label: 'Eux',
        tone: 'them',
        score: input.scores[1 - myTeam],
        seat: null,
        initials: sign(at(1), at(3)),
      },
    ],
    stake: stake && { value: stake.value, multiplier: stake.multiplier, taker: seatOfPlayer(stake.taker) },
    dealWinner: !scored ? null : scored[myTeam] > 0 ? 0 : scored[1 - myTeam] > 0 ? 1 : null,
    winners: input.phase === 'finished' && input.winner !== null ? [input.winner === myTeam ? 0 : 1] : [],
    falls: input.falls ?? 0,
  }
}

export function enculetteFacts(input: {
  phase: TablePhase
  dealNumber: number
  seating: readonly [PlayerId, PlayerId, PlayerId]
  me: PlayerId
  totals: Record<PlayerId, number>
  names: Record<PlayerId, string>
  /** The players who won the game, once it is over. */
  winners: readonly PlayerId[]
}): TableFacts {
  const mine = input.seating.indexOf(input.me)
  const order: { seat: Seat; index: number }[] = (['me', 'left', 'right'] as const).map((seat, i) => ({
    seat,
    index: (mine + i) % 3,
  }))
  return {
    players: 3,
    phase: input.phase,
    dealNumber: input.dealNumber,
    seats: order,
    sides: order.map(({ seat, index }) => {
      const p = input.seating[index]
      const label = input.names[p] ?? p
      return { label, tone: 'player', score: input.totals[p] ?? 0, seat, initials: initialsOf(label) }
    }),
    stake: null,
    dealWinner: null,
    winners:
      input.phase === 'finished'
        ? order.flatMap(({ index }, side) => (input.winners.includes(input.seating[index]) ? [side] : []))
        : [],
    falls: 0,
  }
}

/**
 * The size of an object in a free place: as large as wished, shrunk to fit the box (its
 * width and height in proportion to its size), or null when it would fall under `least`
 * or the box reaches out of the surface: then the object is not laid at all.
 */
export function fitIn(
  box: Box,
  object: { wished: number; least: number; width: number; height: number },
): number | null {
  if (box.x < 0 || box.y < 0) return null
  const size = Math.min(object.wished, box.w / object.width, box.h / object.height)
  return size >= object.least ? size : null
}
