/**
 * Are the odds of the card-by-card analysis right? After each judged card, the analysis says
 * how likely the contract is to be made. Over many finished deals, those odds should match
 * the share of contracts that were made: 50 % shown, one contract in two.
 *
 * The cards of one deal all share its outcome: ten cards of the same deal are one piece of
 * evidence, not ten. The margin is therefore counted on deals, not on cards.
 *
 * Pure: no Vue, no Firestore.
 */
import type { JudgedCard } from './cardAnalysis'
import { type PlayerId, type Seating, teamOfPlayer } from './players'

/** Who played the judged card, with regard to the contract. */
export type Judge = 'taker' | 'partner' | 'defence'

/** A finished deal and its analysis. */
export interface AnalysedDeal {
  judged: JudgedCard[]
  taker: PlayerId
  seating: Seating
  made: boolean
}

export interface CalibrationRow {
  cards: number
  /** Deals those cards come from */
  deals: number
  /** Mean odds of the contract shown after the card, in % */
  shown: number
  /** Share of the cards whose contract was made, in % */
  made: number
  /** Shown minus made, in points: negative when the analysis is too pessimistic for the taker */
  gap: number
  /** Half-width of the 95 % interval around the gap, in points; null on a single deal */
  margin: number | null
}

export interface Calibration {
  /** One row per trick for all the cards, then one per role; rows without a card left out */
  byTrick: (CalibrationRow & { trick: number; judge: Judge | 'all' })[]
  /** The first tricks only (`EARLY_TRICKS`), by odds shown: `from` included, `to` excluded but for 100 */
  byOdds: (CalibrationRow & { from: number; to: number })[]
}

export const EARLY_TRICKS = 4
const ODDS_BOUNDS = [0, 10, 30, 50, 70, 90, 100]
const TRICKS = [1, 2, 3, 4, 5, 6, 7, 8]
const JUDGES: readonly (Judge | 'all')[] = ['all', 'taker', 'partner', 'defence']
/** Standard errors on each side of an estimate that hold 95 % of a normal law */
const Z95 = 1.96

interface Shown {
  /** Rank of the deal */
  deal: number
  trick: number
  judge: Judge
  odds: number
  made: boolean
}

const mean = (values: number[]): number => values.reduce((a, b) => a + b, 0) / values.length

function rowOf(cards: Shown[]): CalibrationRow {
  const shown = mean(cards.map((c) => c.odds))
  const made = mean(cards.map((c) => (c.made ? 100 : 0)))
  const gap = shown - made
  // The gap is a ratio, the summed gaps over the number of cards, with whole deals as the
  // unit of the sample: its variance comes from how far each deal is from the common gap.
  const strays = new Map<number, number>()
  for (const c of cards) strays.set(c.deal, (strays.get(c.deal) ?? 0) + c.odds - (c.made ? 100 : 0) - gap)
  const n = strays.size
  const squares = [...strays.values()].reduce((sum, s) => sum + s * s, 0)
  const margin = n > 1 ? (Z95 * Math.sqrt((n / (n - 1)) * squares)) / cards.length : null
  return { cards: cards.length, deals: n, shown, made, gap, margin }
}

function judgeOf(player: PlayerId, deal: AnalysedDeal): Judge {
  if (player === deal.taker) return 'taker'
  return teamOfPlayer(player, deal.seating) === teamOfPlayer(deal.taker, deal.seating) ? 'partner' : 'defence'
}

/** The odds shown after every judged card, against the outcome of its deal. */
export function calibrate(deals: AnalysedDeal[]): Calibration {
  const cards = deals.flatMap((d, deal) =>
    d.judged
      .filter((c) => c.quality !== 'forced')
      .map((c): Shown => ({
        deal,
        trick: c.trick,
        judge: judgeOf(c.player, d),
        odds: c.oddsAfter,
        made: d.made,
      })),
  )
  const byTrick = TRICKS.flatMap((trick) =>
    JUDGES.flatMap((judge) => {
      const some = cards.filter((c) => c.trick === trick && (judge === 'all' || c.judge === judge))
      return some.length ? [{ trick, judge, ...rowOf(some) }] : []
    }),
  )
  const early = cards.filter((c) => c.trick <= EARLY_TRICKS)
  const byOdds = ODDS_BOUNDS.slice(1).flatMap((to, i) => {
    const from = ODDS_BOUNDS[i]
    const some = early.filter((c) => c.odds >= from && (c.odds < to || (to === 100 && c.odds === 100)))
    return some.length ? [{ from, to, ...rowOf(some) }] : []
  })
  return { byTrick, byOdds }
}
