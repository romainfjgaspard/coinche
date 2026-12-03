/**
 * What the "Partie" view of the statistics reads: a source (journal, seating, target, blitz,
 * scores and point of view), the same for the game in progress and for a finished game read
 * back. The point of view is the reader's team when they played the game, the first duo of
 * the seating (seats 0 and 2) otherwise.
 *
 * Pure: neither Vue nor Firestore.
 */
import type { GameEvent } from './events'
import { type PlayerId, type Seating, partnerOf, playerAtSeat, seatOf, teamOfPlayer } from './players'
import { RULES } from './rules'

export interface GameSource {
  /** The journal, without the bids and cards taken back on a vote */
  events: GameEvent[]
  seating: Seating
  /** The dealer of the first deal, when a deal does not name its own */
  dealer: PlayerId
  target: number
  blitz: boolean
  /** The scores of the two teams, by team number */
  scores: [number, number]
  /** The team shown as « nous » */
  us: 0 | 1
  /** The player at the head of the per-player lists */
  me: PlayerId
}

/** A seat as the game document keeps it: only what tells who sat there. */
export interface SeatHolder {
  uid: string
  bot?: boolean
  formerUid?: string
}
export type Seats = Partial<Record<PlayerId, SeatHolder>>

/** Me, my partner, then the two others in the order of the table. */
export function tableOrder(me: PlayerId, seating: Seating): PlayerId[] {
  const i = seatOf(me, seating)
  return [me, partnerOf(me, seating), playerAtSeat(i + 1, seating), playerAtSeat(i + 3, seating)]
}

/**
 * Who reads the game, if they played it: the human seat this device held (or held before a
 * bot replaced it), otherwise the player chosen on this device when the seating names them.
 * Null for a reader who did not play.
 */
export function readerOf(
  seating: Seating,
  seats: Seats | null,
  uid: string | null,
  chosen: PlayerId | null,
): PlayerId | null {
  if (uid && seats) {
    const held = seating.find((p) => {
      const s = seats[p]
      return s && ((s.uid === uid && !s.bot) || s.formerUid === uid)
    })
    if (held) return held
  }
  return chosen && seating.includes(chosen) ? chosen : null
}

/**
 * The seat in whose name this device may keep an analysis: one it holds in the game
 * document, its human seat first. Null when it holds none, so it cannot write any.
 */
export function writerOf(seating: Seating, seats: Seats | null, uid: string | null): PlayerId | null {
  if (!uid || !seats) return null
  const held = seating.filter((p) => seats[p]?.uid === uid)
  return held.find((p) => !seats[p]?.bot) ?? held[0] ?? null
}

/** The point of view: the reader and their team, or seat 0 and the first duo. */
export function viewpointOf(seating: Seating, reader: PlayerId | null): { me: PlayerId; us: 0 | 1 } {
  const me = reader ?? seating[0]
  return { me, us: teamOfPlayer(me, seating) }
}

/** What the game document of a finished game tells: who sat where, and how it was played. */
export interface PlayedGame {
  seating: Seating
  seats: Seats
  target?: number
  blitz?: boolean
  scores: [number, number]
}

/** The source of a finished game read back: its game document and its journal. */
export function finishedSource(
  game: PlayedGame,
  events: GameEvent[],
  uid: string | null,
  chosen: PlayerId | null,
): GameSource {
  const seating = game.seating
  return {
    events,
    seating,
    // The first dealer, as the archive counts the finesses: every deal names its own.
    dealer: seating[1],
    target: game.target ?? RULES.target,
    blitz: Boolean(game.blitz),
    scores: game.scores,
    ...viewpointOf(seating, readerOf(seating, game.seats, uid, chosen)),
  }
}
