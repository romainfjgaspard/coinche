/**
 * The quality of play over many games, from the card-by-card analyses: per player, how many
 * of their cards were the best one, good, an inaccuracy, a mistake or a blunder, and how many
 * points of odds they cost their side. A forced card (the only one allowed) is not judged.
 *
 * One game is summed up once, when all its deals are analysed (`summarizeGame`); the global
 * stats then add those summaries up (`addTallies`), without reading the analyses deal by deal.
 * A summary also keeps the figures of each deal (`tallyDeal`), raw losses included: an
 * indicator or a threshold can change without analysing the games again.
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

/** The play of one player over one deal, with what it takes to weigh how hard it was. */
export interface DealQuality extends QualityTally {
  /** Cards judged: all but the forced ones */
  judged: number
  /** Judged cards on which the contract depends: their options do not all give it the same odds */
  atStake: number
  /** The part of `oddsLost` lost on those cards */
  lostAtStake: number
  /**
   * What a permitted card drawn at random loses on average, summed over the same decisions:
   * the loss there was to avoid
   */
  lostAtRandom: number
}

/** The figures of one deal of a summary, per player (raw ids). */
export interface DealSummary {
  deal: number
  players: Record<PlayerId, DealQuality>
}

/** A fully analysed game: the figures of the whole game, then of each of its deals. */
export interface GameSummary {
  players: Record<PlayerId, QualityTally>
  /** How many deals it adds up */
  deals: number
  byDeal: DealSummary[]
}

/**
 * The odds each option of a card loses against the best one, for the side that plays it. The
 * options are sorted from the best to the worst for the player: the best comes first, whether
 * they want the contract made or set.
 */
const lossesOf = (card: JudgedCard): number[] =>
  card.options.map((o) => Math.abs(card.options[0].odds - o.odds))

const isAtStake = (card: JudgedCard): boolean => lossesOf(card).some((loss) => loss > 0)

function randomLoss(card: JudgedCard): number {
  const losses = lossesOf(card)
  return losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : 0
}

const sumOf = (cards: JudgedCard[], value: (c: JudgedCard) => number): number =>
  Math.round(100 * cards.reduce((sum, c) => sum + value(c), 0)) / 100

/** One analysed deal summed up per player; a player whose cards were all forced is left out. */
export function tallyDeal(cards: JudgedCard[]): Record<PlayerId, DealQuality> {
  return Object.fromEntries(
    Object.entries(tallyGame([cards])).map(([player, tally]) => {
      const judged = cards.filter((c) => c.player === player && c.quality !== 'forced')
      const atStake = judged.filter(isAtStake)
      return [
        player,
        {
          ...tally,
          judged: judged.length,
          atStake: atStake.length,
          oddsLost: sumOf(judged, (c) => c.oddsLoss),
          lostAtStake: sumOf(atStake, (c) => c.oddsLoss),
          lostAtRandom: sumOf(judged, randomLoss),
        },
      ]
    }),
  )
}

/**
 * The summary of a game from the numbers of the deals to analyse and the analyses at hand;
 * null as long as one of those deals has none.
 */
export function summarizeGame(
  deals: number[],
  analyses: ReadonlyMap<number, JudgedCard[]>,
): GameSummary | null {
  const analysed = deals.flatMap((deal) => {
    const cards = analyses.get(deal)
    return cards ? [{ deal, cards }] : []
  })
  if (analysed.length < deals.length) return null
  return {
    players: tallyGame(analysed.map((d) => d.cards)),
    deals: analysed.length,
    byDeal: analysed.map((d) => ({ deal: d.deal, players: tallyDeal(d.cards) })),
  }
}
