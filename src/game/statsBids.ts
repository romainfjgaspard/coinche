/**
 * Bidding statistics read from the deal summaries (`ArchiveDeal`): the same code serves the
 * game in progress (its summary drawn from the journal by `dealLogOf`) and every archived
 * game (its `dealLog`).
 *
 * - The situation of a take, or of a player in his team's contract: at the opening (he
 *   launched the colour of the contract) or in support (his partner had said it first).
 * - Opener and follower, with the success of the contracts.
 * - The coinches and surcoinches each one laid, won or lost; desperate coinches aside.
 *
 * Pure: neither Firestore nor Vue.
 */
import type { ArchiveDeal } from './archive'
import type { BiddingEntry, Declaration } from './bidding'
import { type PlayerId, type Seating, teamOfPlayer } from './players'

/**
 * At the opening: the player launched the colour of the contract, his partner had not said
 * it before his first announcement in it. In support: the partner had said it first.
 */
export type Situation = 'opening' | 'support'

/** The declaration of an announcement: the suit of a contract, or that of a capot or a générale. */
function declarationOf(b: BiddingEntry): Declaration | null {
  if (b.kind === 'contract') return b.suit
  if (b.kind === 'capot' || b.kind === 'generale') return b.declaration
  return null
}

/** The declaration of the contract of a deal: its last announcement. Null when all passed. */
export function contractDeclaration(d: ArchiveDeal): Declaration | null {
  for (let i = d.bids.length - 1; i >= 0; i--) {
    const declaration = declarationOf(d.bids[i])
    if (declaration) return declaration
  }
  return null
}

/**
 * The situation of a player of the team that has the contract: at the opening if his
 * partner had not said the colour of the contract before his own first announcement in it,
 * in support otherwise. Raises and the opponents' announcements change nothing:
 * « A 80♠, B 90♠, A 100♠ » leaves A at the opening and B in support. Null when the player
 * is not in the taker's team, or never said the colour of the contract.
 */
export function situationOf(d: ArchiveDeal, player: PlayerId, seating: Seating): Situation | null {
  if (!d.taker || teamOfPlayer(player, seating) !== teamOfPlayer(d.taker, seating)) return null
  const declaration = contractDeclaration(d)
  if (!declaration) return null
  let partnerFirst = false
  for (const b of d.bids) {
    if (declarationOf(b) !== declaration) continue
    if (b.player === player) return partnerFirst ? 'support' : 'opening'
    if (teamOfPlayer(b.player, seating) === teamOfPlayer(player, seating)) partnerFirst = true
  }
  return null
}

/** The situation of the take of a deal: that of its taker. Null when everybody passed. */
export const takeSituation = (d: ArchiveDeal, seating: Seating): Situation | null =>
  d.taker ? situationOf(d, d.taker, seating) : null

/** What the deal summaries tell of one player's bidding, or of a group of players. */
export interface BiddingLine {
  /** Contracts of his team where he opened the colour (alone or followed), and those made */
  opener: number
  openerMade: number
  /** Contracts of his team where he raised the colour of his partner, and those made */
  follower: number
  followerMade: number
  /** Coinches laid (desperate ones aside), and those won: the contract failed */
  coinches: number
  coinchesWon: number
  /** Surcoinches laid, and those won: the contract made */
  surcoinches: number
  surcoinchesWon: number
}

export const emptyBiddingLine = (): BiddingLine => ({
  opener: 0,
  openerMade: 0,
  follower: 0,
  followerMade: 0,
  coinches: 0,
  coinchesWon: 0,
  surcoinches: 0,
  surcoinchesWon: 0,
})

/**
 * Adds the deals of one game to the lines of its players. `seating` is the seating the deal
 * summaries were written with (bots under their own seat); `keyOf` names the line a player
 * counts in (all the bots of one level make one player in the global statistics).
 */
export function addBidding(
  into: Map<string, BiddingLine>,
  deals: ArchiveDeal[],
  seating: Seating,
  keyOf: (p: PlayerId) => string = (p) => p,
): Map<string, BiddingLine> {
  const lineOf = (p: PlayerId): BiddingLine => {
    const key = keyOf(p)
    if (!into.has(key)) into.set(key, emptyBiddingLine())
    return into.get(key)!
  }
  for (const d of deals) {
    if (!d.taker) continue
    const made = d.status !== 'down'
    for (const p of new Set(seating)) {
      const situation = situationOf(d, p, seating)
      if (!situation) continue
      const line = lineOf(p)
      if (situation === 'opening') {
        line.opener += 1
        if (made) line.openerMade += 1
      } else {
        line.follower += 1
        if (made) line.followerMade += 1
      }
    }
    for (const b of d.bids) {
      if (b.kind === 'coinche' && !d.desperate) {
        const line = lineOf(b.player)
        line.coinches += 1
        if (!made) line.coinchesWon += 1
      } else if (b.kind === 'surcoinche') {
        const line = lineOf(b.player)
        line.surcoinches += 1
        if (made) line.surcoinchesWon += 1
      }
    }
  }
  return into
}

/** The bidding of each player of one game: the game in progress. */
export const biddingOf = (deals: ArchiveDeal[], seating: Seating): Map<PlayerId, BiddingLine> =>
  addBidding(new Map(), deals, seating)
