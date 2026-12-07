/**
 * What an ambiance's objects need to know about the table (docs/DECOR.md), apart from
 * where they may stand: the facts of the game, seen from my seat. Each table builds them
 * (the coinche's, the enculette's) and hands them to its surface with the free places of
 * its own layout; the objects only draw. Pure.
 */
import type { BiddingState } from '../game/bidding'
import type { GameEvent } from '../game/events'
import { type PlayerId, type Seating, seatOf, teamOfPlayer } from '../game/players'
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
  /**
   * Beside each player's place, on the PC, a second free place for what keeps their
   * object company (the Arcade's monster by its coin slot); none on the phone.
   */
  beside: Partial<Record<Seat, Box>>
  /** The box of each pile of tricks, whole deal's worth, where a gathered trick lands. */
  piles: Partial<Record<Seat, Box>>
  /**
   * Free places at the edges of the screen, where something may lean in from off it (the
   * Jungle's leaves): each touches the screen's corner or side it leans in from.
   */
  margins: Margin[]
}

/** Where something leans in from: a corner of the screen, or a side. */
export type MarginFrom =
  'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'left' | 'right' | 'top' | 'bottom'

/** A side of a box. */
export type BoxSide = 'left' | 'right' | 'top' | 'bottom'

/**
 * A free place at the edge of the screen, in the surface's frame, and the edge it touches.
 * What leans in from it may go off the screen past the sides of its box that are the
 * screen's own edges (`open`: absent, those of its corner or side); past the others (the
 * header above the room, on the PC), it is cut.
 */
export interface Margin {
  box: Box
  from: MarginFrom
  open?: readonly BoxSide[]
}

/** The sides of a margin's box past which what leans in from it may go off the screen. */
export function openSides(margin: Margin): readonly BoxSide[] {
  return margin.open ?? (['left', 'right', 'top', 'bottom'] as const).filter((s) => margin.from.includes(s))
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
  /** The deals of the game whose taker fell so far, by side (index in `sides`): none at the enculette. */
  falls: number[]
  /** The trick last gathered in the deal, once one is. */
  gathered: Gathered | null
}

/** A trick gathered onto a pile, as the table watching it learns of it. */
export interface Gathered {
  /** The tricks gathered in the deal so far, this one included: it grows by one at each. */
  count: number
  dealNumber: number
  /** The seat of the pile it went onto, and the side (index in `sides`) it scores for. */
  seat: Seat
  side: number
  /** What it is worth: its cards, ten more for the last trick of the deal. */
  points: number
  /** The side whose belote it completes (it holds the rebelote), or null. */
  belote: number | null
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
  /** The deals of the game whose taker fell so far, by team (`fallsByTeam`). */
  falls?: [number, number]
  /** The trick last gathered in the deal: the team it scores for, that of a belote it completes. */
  gathered?: { count: number; seat: Seat; team: number; points: number; beloteTeam: number | null } | null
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
  const sideOfTeam = (team: number) => (team === myTeam ? 0 : 1)
  const falls = input.falls ?? [0, 0]
  const g = input.gathered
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
    falls: [falls[myTeam], falls[1 - myTeam]],
    gathered: g
      ? {
          count: g.count,
          dealNumber: input.dealNumber,
          seat: g.seat,
          side: sideOfTeam(g.team),
          points: g.points,
          belote: g.beloteTeam === null ? null : sideOfTeam(g.beloteTeam),
        }
      : null,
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
  /** The trick last gathered in the deal: who took it, what it is worth. */
  gathered?: { count: number; winner: PlayerId; points: number } | null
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
    falls: [0, 0, 0],
    gathered: gatheredAt(input.gathered ?? null),
  }

  function gatheredAt(g: { count: number; winner: PlayerId; points: number } | null): Gathered | null {
    const side = g ? order.findIndex(({ index }) => input.seating[index] === g.winner) : -1
    return g && side >= 0
      ? {
          count: g.count,
          dealNumber: input.dealNumber,
          seat: order[side].seat,
          side,
          points: g.points,
          belote: null,
        }
      : null
  }
}

/** The deals of the game whose taker fell, by team: each `deal_done` down counts against the last taker's. */
export function fallsByTeam(events: readonly GameEvent[], seating: Seating): [number, number] {
  const falls: [number, number] = [0, 0]
  let taker: PlayerId | null = null
  for (const e of events) {
    if (e.type === 'contract_set') taker = e.taker
    if (e.type === 'deal_done') {
      if (e.status === 'down' && taker) falls[teamOfPlayer(taker, seating)] += 1
      taker = null
    }
  }
  return falls
}

/**
 * Whether the last of these tricks holds the rebelote: the second of the declarer's king
 * and queen of trumps, the one that wins the belote's points.
 */
export function beloteCompleted(
  tricks: readonly { plays: readonly { player: PlayerId; card: string }[] }[],
  trump: string | null,
  declarer: PlayerId | null,
): boolean {
  if (!trump || !declarer || tricks.length === 0) return false
  const pair = new Set([`K${trump}`, `Q${trump}`])
  const halves = (t: (typeof tricks)[number]) =>
    t.plays.filter((p) => p.player === declarer && pair.has(p.card)).length
  const before = tricks.slice(0, -1).reduce((n, t) => n + halves(t), 0)
  return before < 2 && before + halves(tricks.at(-1)!) === 2
}

/** The side of a seat: me and my partner against the two on my sides; each player at the enculette. */
export function sideOfSeat(facts: TableFacts, seat: Seat): number {
  if (facts.players === 3) return facts.sides.findIndex((s) => s.seat === seat)
  return seat === 'me' || seat === 'top' ? 0 : 1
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

/** Whether two boxes overlap. */
const touch = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/**
 * The first of these free places that overlaps none of those already taken: places of
 * different kinds may overlap, and an object only stands where nothing else does.
 */
export function firstClear(
  candidates: readonly (Box | null | undefined)[],
  taken: readonly Box[],
): Box | null {
  return candidates.find((c): c is Box => !!c && !taken.some((t) => touch(c, t))) ?? null
}

/** What `roomMargins` needs of a PC table's layout (`useTableLayout`). */
export interface RoomLayout {
  u: number
  width: number
  height: number
  header: number
  felt: Box
  rim: number
  cardW: number
  handStep: number
  fanW: number
  fanStep: number
}

/**
 * The room around a PC table, in the felt's frame (inside its rim): its foot, under the
 * felt, either side of my hand, as wide as eight cards; its top corners and sides, left of
 * the felt and right of it, from the header down to the top of the side players' hands
 * (`sideTop`, in the screen's frame); and its top, under the header, which cuts what leans
 * in from it, from those corners to my partner's hand (or where it would be). Under the
 * side players' names, the bidding panel may reach the edges of the screen: nothing leans
 * in there.
 */
export function roomMargins(l: RoomLayout, sideTop: number): Margin[] {
  const room = (x: number, y: number, w: number, h: number): Box => ({
    x: x - l.felt.x - l.rim,
    y: y - l.felt.y - l.rim,
    w,
    h,
  })
  const besideHand = l.width / 2 - (l.cardW + 7 * l.handStep) / 2 - 12 * l.u
  const besideFan = l.width / 2 - (l.fanW + 7 * l.fanStep) / 2 - 12 * l.u
  const under = l.felt.y + l.felt.h
  const over = l.felt.y - 10 * l.u - l.header
  const beside = l.felt.x - 10 * l.u
  const column = sideTop - 12 * l.u - l.header
  return [
    { box: room(0, under, besideHand, l.height - under), from: 'bottom-left' },
    { box: room(l.width - besideHand, under, besideHand, l.height - under), from: 'bottom-right' },
    { box: room(beside, l.header, besideFan - beside, over), from: 'top', open: [] },
    { box: room(l.width - besideFan, l.header, besideFan - beside, over), from: 'top', open: [] },
    { box: room(0, l.header, beside, column), from: 'top-left', open: ['left'] },
    { box: room(l.width - beside, l.header, beside, column), from: 'top-right', open: ['right'] },
  ]
}
