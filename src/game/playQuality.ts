/**
 * The quality of play over many games, from the card-by-card analyses: per player, how many
 * of their cards were the best one, good, an inaccuracy, a mistake or a blunder, and how many
 * points of odds they cost their side. A forced card (the only one allowed) is not judged.
 *
 * One game is summed up once, when all its deals are analysed (`tallyGame`); the global stats
 * then add those summaries up (`addTallies`), without reading the analyses deal by deal.
 * Pure: no Vue, no Firestore.
 */
import type { JudgedCard, Quality } from './cardAnalysis'
import type { PlayerId } from './players'

export type JudgedQuality = Exclude<Quality, 'forced'>
export const JUDGED_QUALITIES: readonly JudgedQuality[] = ['best', 'good', 'inaccuracy', 'mistake', 'blunder']

export interface QualityTally {
  best: number
  good: number
  inaccuracy: number
  mistake: number
  blunder: number
  /** Points of odds lost against the best card, summed over the judged cards */
  oddsLost: number
}

const emptyTally = (): QualityTally => ({
  best: 0,
  good: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
  oddsLost: 0,
})

/** The judged cards of a tally: all but the forced ones. */
export const judgedCards = (t: QualityTally): number => t.best + t.good + t.inaccuracy + t.mistake + t.blunder

/** The share of best and good cards, in %; null without a judged card. */
export const accuracy = (t: QualityTally): number | null =>
  judgedCards(t) ? (100 * (t.best + t.good)) / judgedCards(t) : null

/** One game summed up per player (raw ids, bots by their own seat), from its analysed deals. */
export function tallyGame(deals: JudgedCard[][]): Record<PlayerId, QualityTally> {
  const out: Record<PlayerId, QualityTally> = {}
  for (const card of deals.flat()) {
    if (card.quality === 'forced') continue
    const t = (out[card.player] ??= emptyTally())
    t[card.quality] += 1
    t.oddsLost += card.oddsLoss
  }
  for (const t of Object.values(out)) t.oddsLost = Math.round(t.oddsLost * 10) / 10
  return out
}

/**
 * Game summaries added up per player. `keyOf` merges ids into one player (the bots of one
 * level into one "Bot"), as in the other global stats.
 */
export function addTallies(
  games: Record<PlayerId, QualityTally>[],
  keyOf: (p: PlayerId) => PlayerId = (p) => p,
): Map<PlayerId, QualityTally> {
  const out = new Map<PlayerId, QualityTally>()
  for (const game of games)
    for (const [p, t] of Object.entries(game)) {
      const k = keyOf(p)
      const sum = out.get(k) ?? emptyTally()
      for (const q of JUDGED_QUALITIES) sum[q] += t[q]
      sum.oddsLost += t.oddsLost
      out.set(k, sum)
    }
  return out
}
