/**
 * Finesses, the house rule.
 *
 * A finesse is tried when a player keeps the ace of the suit led while nobody has trumped
 * the trick yet: he would rather bring it out later. Its outcome is read in the trick where
 * the ace finally falls: failed when the ace does not take that trick (trumped, or
 * discarded on another suit); passed when it does, and among those, ten taken when an
 * opponent played the ten of the ace's suit in that trick. The partner's ten, or a ten of
 * another suit, leaves the finesse passed.
 *
 * Pure: computed from the journal alone, live as well as afterwards.
 */
import { type TrumpMode, type Card, type Suit, isTrump, suitOf } from './cards'
import type { GameEvent } from './events'
import { type PlayerId, type Seating, nextPlayer } from './players'
import { type CompletedTrick, applyPlayed, newPlay } from './play'
import { dealerOf, seatingOf } from './replay'

/** Passed: the ace took the trick where it fell. Failed: it did not. */
export type FinesseResult = 'passed' | 'failed'

export interface Finesse {
  player: PlayerId
  /** The suit of the ace kept */
  suit: Suit
  /** Number of the trick (1-8) where the ace was kept */
  keptUntil: number
  /** Number of the trick where the ace fell */
  leftAt: number
  result: FinesseResult
  /** Passed, and an opponent played the ten of the ace's suit in the trick where it fell */
  tenTaken: boolean
  dealNumber: number
}

export interface FinesseTally {
  tried: number
  passed: number
  /** Among the passed ones */
  tenTaken: number
  failed: number
}

const empty = (): FinesseTally => ({ tried: 0, passed: 0, tenTaken: 0, failed: 0 })

/**
 * The bar of a player's finesses, in % of those tried: the tens taken, the other passed
 * ones, the failed ones. `tenOf` is the number of tried finesses whose tens are counted
 * (older archives do not count them): unless it is all of them, the tens stay inside the
 * passed ones rather than draw a share they do not have.
 */
export function finesseBar(t: FinesseTally & { tenOf: number }): {
  tens: number
  passed: number
  failed: number
} {
  if (!t.tried) return { tens: 0, passed: 0, failed: 0 }
  const share = (n: number): number => (100 * n) / t.tried
  const tens = t.tenOf === t.tried ? t.tenTaken : 0
  return { tens: share(tens), passed: share(t.passed - tens), failed: share(t.failed) }
}

/**
 * The finesses of a deal, from its completed tricks.
 *
 * That a player held the ace is only known because he plays it later: a finesse appears
 * in the trick where the ace falls. Live, the figures fill in trick by trick and are final
 * at the end of the deal.
 */
export function finessesOfTricks(tricks: CompletedTrick[], trump: TrumpMode, dealNumber = 0): Finesse[] {
  // The trick where each player played each card.
  const playedAt = new Map<string, number>()
  tricks.forEach((t, i) => t.plays.forEach((p) => playedAt.set(`${p.player}:${p.card}`, i)))

  const out: Finesse[] = []
  const alreadySeen = new Set<string>()

  tricks.forEach((trick, i) => {
    const lead = suitOf(trick.plays[0].card)
    if (lead === trump) return
    const ace = `A${lead}` as Card

    trick.plays.forEach((move, rank) => {
      if (rank === 0 || move.card === ace) return
      if (trick.plays.slice(0, rank).some((c) => isTrump(c.card, trump))) return
      const key = `${move.player}:${ace}`
      const fall = playedAt.get(key)
      // He kept it if he plays it in a later trick.
      if (fall === undefined || fall <= i || alreadySeen.has(key)) return
      alreadySeen.add(key)

      const where = tricks[fall]
      const passed = where.winner === move.player
      // The four play in turn round the table: an opponent is an odd number of plays away.
      const own = where.plays.findIndex((c) => c.player === move.player)
      const tenTaken =
        passed && where.plays.some((c, k) => c.card === `10${lead}` && Math.abs(k - own) % 2 === 1)
      out.push({
        player: move.player,
        suit: lead,
        keptUntil: i + 1,
        leftAt: fall + 1,
        result: passed ? 'passed' : 'failed',
        tenTaken,
        dealNumber,
      })
    })
  })

  return out
}

/** Replays each deal of the journal and reads its finesses. */
export function finessesOfGame(events: GameEvent[], dealer: PlayerId, seating: Seating): Finesse[] {
  const out: Finesse[] = []

  const bounds: number[] = []
  events.forEach((e, i) => e.type === 'deal_started' && bounds.push(i))
  bounds.push(events.length)

  for (let b = 0; b < bounds.length - 1; b++) {
    const bucket = events.slice(bounds[b], bounds[b + 1])
    const opening = bucket[0]
    if (opening.type !== 'deal_started') continue
    const contract = bucket.find((e) => e.type === 'contract_set')
    if (!contract || contract.type !== 'contract_set') continue

    const spots = seatingOf(events.slice(0, bounds[b + 1]), seating)
    const dealDealer = dealerOf(bucket, dealer)
    const first = contract.generale ? contract.taker : nextPlayer(dealDealer, spots)
    let state = newPlay(contract.declaration === 'ta' ? 'ta' : contract.trump, first, spots)
    for (const e of bucket) {
      if (e.type !== 'card_played') continue
      try {
        state = applyPlayed(state, e.player, e.card)
      } catch {
        continue
      }
    }
    out.push(...finessesOfTricks(state.completed, contract.trump, opening.dealNumber))
  }
  return out
}

/** The tally per player, for the tables. */
export function finesseTallies(list: Finesse[]): Map<PlayerId, FinesseTally> {
  const out = new Map<PlayerId, FinesseTally>()
  for (const finesse of list) {
    if (!out.has(finesse.player)) out.set(finesse.player, empty())
    const t = out.get(finesse.player)!
    t.tried += 1
    if (finesse.result === 'passed') t.passed += 1
    else t.failed += 1
    if (finesse.tenTaken) t.tenTaken += 1
  }
  return out
}
