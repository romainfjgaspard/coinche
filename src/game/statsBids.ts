/**
 * Bidding statistics read from the deal summaries (`ArchiveDeal`): the same code serves the
 * game in progress (its summary drawn from the journal by `dealLogOf`) and every archived
 * game (its `dealLog`).
 *
 * - The situation of a take, or of a player in his team's contract: at the opening (he
 *   launched the colour of the contract) or in support (his partner had said it first).
 * - Each player's own takes at the opening and in support, with the contracts made.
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
  /** His takes at the opening (he launched the colour of his contract), and those made */
  opening: number
  openingMade: number
  /** His takes in support (he raised the colour his partner had said first), and those made */
  support: number
  supportMade: number
  /** Coinches laid (desperate ones aside), and those won: the contract failed */
  coinches: number
  coinchesWon: number
  /** Surcoinches laid, and those won: the contract made */
  surcoinches: number
  surcoinchesWon: number
}

export const emptyBiddingLine = (): BiddingLine => ({
  opening: 0,
  openingMade: 0,
  support: 0,
  supportMade: 0,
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
    const situation = takeSituation(d, seating)
    if (situation) {
      const line = lineOf(d.taker)
      line[situation] += 1
      if (made) line[`${situation}Made`] += 1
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

/** The takes and those made, in one situation. */
export interface SituationCount {
  takes: number
  made: number
}

/**
 * The takes of a group of players in each situation, all together: the reference against
 * which each player's success at the opening and in support is read.
 */
export function groupSituations(lines: BiddingLine[]): Record<Situation, SituationCount> {
  const sum = (key: Situation): SituationCount => ({
    takes: lines.reduce((s, l) => s + l[key], 0),
    made: lines.reduce((s, l) => s + l[`${key}Made`], 0),
  })
  return { opening: sum('opening'), support: sum('support') }
}

/** The bidding of each player of one game: the game in progress. */
export const biddingOf = (deals: ArchiveDeal[], seating: Seating): Map<PlayerId, BiddingLine> =>
  addBidding(new Map(), deals, seating)
