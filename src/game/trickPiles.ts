/**
 * The piles of tricks gathered in a deal (docs/DECOR.md): face down, one per team at the
 * coinche, one per player at the enculette. A pile lies in front of whoever of its side
 * took the side's first trick of the deal, and grows trick after trick; the next deal
 * starts with none. Everything follows from the winners of the tricks already gathered,
 * in order: nothing is written for it. Pure.
 */
import type { PlayerId } from './players'

export interface TrickPile {
  /** In front of whom it lies: the first of its side to take a trick in the deal. */
  owner: PlayerId
  /** The tricks it holds. */
  count: number
}

/**
 * The piles of a deal, in the order they were started, from the winners of the tricks
 * gathered so far. `sideOf` names the side a player gathers for: their team at the
 * coinche, themself at the enculette.
 */
export function trickPiles(winners: readonly PlayerId[], sideOf: (p: PlayerId) => unknown): TrickPile[] {
  const piles = new Map<unknown, TrickPile>()
  for (const winner of winners) {
    const side = sideOf(winner)
    const pile = piles.get(side)
    if (pile) pile.count += 1
    else piles.set(side, { owner: winner, count: 1 })
  }
  return [...piles.values()]
}

/** Whose pile a trick taken by `winner` goes onto, after the tricks `before` it. */
export function pileOwner(
  winners: readonly PlayerId[],
  winner: PlayerId,
  sideOf: (p: PlayerId) => unknown,
): PlayerId {
  const side = sideOf(winner)
  return winners.find((w) => sideOf(w) === side) ?? winner
}
