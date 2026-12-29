/**
 * The quality of play over many games, from the card-by-card analyses: per player, how many
 * of their cards were the best one, good, an inaccuracy, a mistake or a blunder, and how many
 * points of odds they cost their side. A forced card (the only one allowed) is not judged.
 *
 * One game is summed up once, when all its deals are analysed (`summarizeGame`); the global
 * stats then add those summaries up (`addTallies`), without reading the analyses deal by deal.
 * A summary also keeps the figures of each deal (`tallyDeal`), raw losses included: an
 * indicator or a threshold can change without analysing the games again.
 *
 * The players are compared on those figures (`measurePlay`): the odds lost per card at stake,
 * with the band where the true value lies eight chances in ten, and ranked only as far as
 * the bands tell them apart (`rankPlay`).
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

/**
 * Cards at stake from which a player's loss is shown with its band and may be ranked: below,
 * a few costly cards make the whole figure.
 */
export const STAKE_CARDS_MIN = 100

/** Half the width of a band, in standard errors: the true value lies inside eight chances in ten. */
export const BAND_Z = 1.28

export interface StakeLoss {
  /** Points of odds lost per card at stake, on average; null without such a card */
  loss: number | null
  /** Standard error of that loss; null with fewer than two deals */
  se: number | null
  /** Where the true loss lies eight chances in ten; null with fewer than two deals */
  band: { low: number; high: number } | null
}

const total = <T>(items: readonly T[], value: (item: T) => number): number =>
  items.reduce((sum, item) => sum + value(item), 0)

/**
 * The odds a player loses per card at stake over their deals: the sum of the losses over the
 * sum of the cards, so that a deal weighs as many cards as it holds.
 *
 * Its standard error is that of a ratio of two sums over the deals: the cards of one deal
 * share its contract and its hands, so the deal is what is drawn, not the card. Each deal
 * leaves a residual, its loss minus what the average loss would have made of its cards; the
 * error is the spread of those residuals. Nothing is drawn at random: the same deals always
 * give the same band.
 */
export function stakeLoss(deals: readonly DealQuality[]): StakeLoss {
  const cards = total(deals, (d) => d.atStake)
  if (!cards) return { loss: null, se: null, band: null }
  const loss = total(deals, (d) => d.lostAtStake) / cards
  if (deals.length < 2) return { loss, se: null, band: null }
  const squares = total(deals, (d) => (d.lostAtStake - loss * d.atStake) ** 2)
  const se = Math.sqrt((deals.length / (deals.length - 1)) * squares) / cards
  return { loss, se, band: { low: Math.max(0, loss - BAND_Z * se), high: loss + BAND_Z * se } }
}

/** How a player played the cards over the measured games. */
export interface PlayMeasure extends StakeLoss {
  player: PlayerId
  /** Deals in which they had a card to judge */
  deals: number
  /** Their judged cards by quality, cards without stake included */
  tally: QualityTally
  judged: number
  /** Judged cards on which the contract depended, and those on which it did not */
  atStake: number
  noStake: number
  /** The share of best and good cards among the judged ones, in %; null without one */
  accuracy: number | null
  /**
   * The share of the avoidable loss they avoided, from 0 (what a card at random loses on the
   * same decisions) to 1 (nothing lost); negative for worse than random. It takes out how
   * hard the decisions were. Null when there was nothing to lose.
   */
  avoided: number | null
}

/** The figures of several players of one deal as one player: the bots of a level. */
function mergeDeal(a: DealQuality, b: DealQuality): DealQuality {
  const out = { ...a }
  for (const k of Object.keys(b) as (keyof DealQuality)[]) out[k] += b[k]
  return out
}

/**
 * Each player measured over the deals of the games given, one list of deals per game. `keyOf`
 * merges ids into one player, within each deal first: a deal stays one unit however many
 * bots of a level sat at it.
 */
export function measurePlay(
  games: readonly (readonly DealSummary[])[],
  keyOf: (p: PlayerId) => PlayerId = (p) => p,
): PlayMeasure[] {
  const dealsOf = new Map<PlayerId, DealQuality[]>()
  for (const deal of games.flat()) {
    const merged = new Map<PlayerId, DealQuality>()
    for (const [p, figures] of Object.entries(deal.players)) {
      const k = keyOf(p)
      const known = merged.get(k)
      merged.set(k, known ? mergeDeal(known, figures) : figures)
    }
    for (const [k, figures] of merged) dealsOf.set(k, [...(dealsOf.get(k) ?? []), figures])
  }
  return [...dealsOf].map(([player, deals]) => {
    const tally = emptyTally()
    for (const q of JUDGED_QUALITIES) tally[q] = total(deals, (d) => d[q])
    tally.oddsLost = total(deals, (d) => d.oddsLost)
    const judged = total(deals, (d) => d.judged)
    const atStake = total(deals, (d) => d.atStake)
    const toAvoid = total(deals, (d) => d.lostAtRandom)
    return {
      player,
      deals: deals.length,
      tally,
      judged,
      atStake,
      noStake: judged - atStake,
      accuracy: accuracy(tally),
      avoided: toAvoid > 0 ? 1 - total(deals, (d) => d.lostAtStake) / toAvoid : null,
      ...stakeLoss(deals),
    }
  })
}

/**
 * Where a player stands among the others:
 * - `ranked`: their band touches no other one, the data tell them apart from everyone;
 * - `level`: their band overlaps another one, they are not told apart yet, and have no rank;
 * - `short`: too few cards at stake to be compared at all.
 */
export type Standing = { kind: 'ranked'; rank: number } | { kind: 'level'; group: number } | { kind: 'short' }

export interface RankedPlay extends PlayMeasure {
  standing: Standing
}

type Comparable = PlayMeasure & { loss: number; band: { low: number; high: number } }
const isComparable = (m: PlayMeasure): m is Comparable =>
  m.atStake >= STAKE_CARDS_MIN && m.loss !== null && m.band !== null

/**
 * The players in the order of the table, each with their standing.
 *
 * Those with enough cards at stake come first, sorted on their loss, the smallest first. Two
 * of them whose bands overlap or touch are not told apart, and neither are two players each
 * level with a third one: the groups are the chains of overlapping bands. Whoever is alone
 * in their chain gets a rank, counted over every player sorted before them; the members of
 * a group get none. The others follow, the nearest to the threshold first.
 */
export function rankPlay(measures: readonly PlayMeasure[]): RankedPlay[] {
  const compared = measures.filter(isComparable).sort((a, b) => a.band.low - b.band.low)
  const chains: Comparable[][] = []
  let reach = -Infinity
  for (const m of compared) {
    if (m.band.low <= reach) chains[chains.length - 1].push(m)
    else chains.push([m])
    reach = Math.max(reach, m.band.high)
  }
  const out: RankedPlay[] = []
  let groups = 0
  for (const chain of chains) {
    const standing: Standing =
      chain.length === 1 ? { kind: 'ranked', rank: out.length + 1 } : { kind: 'level', group: ++groups }
    for (const m of chain.sort((a, b) => a.loss - b.loss)) out.push({ ...m, standing })
  }
  const short = measures.filter((m) => !isComparable(m)).sort((a, b) => b.atStake - a.atStake)
  return [...out, ...short.map((m) => ({ ...m, standing: { kind: 'short' as const } }))]
}
