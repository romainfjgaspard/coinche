/**
 * The piles of tricks gathered in a deal (docs/DECOR.md): face down, one per team at the
 * coinche, one per player at the enculette. Each pile lies at a fixed place: at the
 * coinche, ours in front of me and theirs in front of the opponent on my left
 * (`teamPileOwner`), whoever takes the tricks; at the enculette, each player's in front of
 * them. A pile grows trick after trick; the next deal starts with none. Everything follows
 * from the winners of the tricks already gathered: nothing is written for it. Pure.
 */
import { type PlayerId, type Seating, nextPlayer, teamOfPlayer } from './players'

export interface TrickPile {
  /** In front of whom it lies. */
  owner: PlayerId
  /** The tricks it holds. */
  count: number
}

/**
 * At the coinche, seen from `me`: in front of whom the pile of a trick taken by `winner`
 * lies. Our team's in front of me, the other team's in front of the opponent on my left.
 */
export const teamPileOwner =
  (me: PlayerId, seating: Seating) =>
  (winner: PlayerId): PlayerId =>
    teamOfPlayer(winner, seating) === teamOfPlayer(me, seating) ? me : nextPlayer(me, seating)

/**
 * The piles of a deal, in the order they were started, from the winners of the tricks
 * gathered so far. `ownerOf` names in front of whom a winner's trick goes: `teamPileOwner`
 * at the coinche, the winner themself at the enculette.
 */
export function trickPiles(winners: readonly PlayerId[], ownerOf: (p: PlayerId) => PlayerId): TrickPile[] {
  const piles = new Map<PlayerId, TrickPile>()
  for (const winner of winners) {
    const owner = ownerOf(winner)
    const pile = piles.get(owner)
    if (pile) pile.count += 1
    else piles.set(owner, { owner, count: 1 })
  }
  return [...piles.values()]
}
