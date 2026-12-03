/**
 * What lives on the foyer's table between two deals (docs/DECOR.md): the glass in front
 * of each player goes down a little at every deal, and is poured again at the next game;
 * the ashtray fills up. The table reacts to the game: the taker who falls downs their
 * glass at once, and at the end of the game the losers pay their round, the winners'
 * glasses poured full. Pure: the drawing is `ambiances/foyer/`. Nothing here moves while
 * a card is played: the levels change with the deal and its count only.
 */
import type { Seat, TableFacts } from './tableScene'

/** The last sip, left in the glass however long the game. */
export const BEER_FLOOR = 0.08
/** A full ashtray: the butts beyond are not drawn. */
export const MAX_BUTTS = 12

/** How much each seat drinks per deal: everyone at a pace of their own. */
const PACES = [0.075, 0.062, 0.069, 0.056] as const

/** The level of the glass at a seat (0 to 1), full before the first deal and at it. */
export function beerLevel(dealNumber: number, seat: number): number {
  const pace = PACES[((seat % PACES.length) + PACES.length) % PACES.length]
  const drunk = Math.max(0, dealNumber - 1) * pace
  return Math.max(BEER_FLOOR, Math.round((1 - drunk) * 1000) / 1000)
}

/** The butts in the ashtray: one more at every deal after the first. */
export function buttCount(dealNumber: number): number {
  return Math.min(MAX_BUTTS, Math.max(0, dealNumber - 1))
}

/**
 * How a glass comes to its level: `sip`, the slow going down of the evening; `downed`,
 * emptied at once by the taker who falls; `round`, poured full for a winner of the game.
 */
export type Pour = 'sip' | 'downed' | 'round'

/** The side of a player: at the coinche, me and my partner against the two on my sides. */
function sideOf(facts: TableFacts, seat: Seat): number {
  if (facts.players === 3) return facts.sides.findIndex((s) => s.seat === seat)
  return seat === 'me' || seat === 'top' ? 0 : 1
}

/** The glass in front of a player (their place around the table and their seat). */
export function glassOf(
  facts: TableFacts,
  player: { seat: Seat; index: number },
): { level: number; pour: Pour } {
  if (facts.phase === 'finished' && facts.winners.includes(sideOf(facts, player.seat))) {
    return { level: 1, pour: 'round' }
  }
  const counted = facts.phase === 'scoring' || facts.phase === 'finished'
  const stake = facts.stake
  if (counted && stake && stake.taker === player.seat && facts.dealWinner !== null) {
    if (facts.dealWinner !== sideOf(facts, stake.taker)) return { level: 0, pour: 'downed' }
  }
  return { level: beerLevel(facts.dealNumber, player.index), pour: 'sip' }
}
