/**
 * How much of a judgement is luck. The same cards are judged from two draws of the hidden
 * hands: most must keep their quality, and the odds must not move by more than the screen
 * says. Fewer layouts, or a draw that jumps about, would show here first. Only the cards from
 * the fifth trick on, which are quick to solve; `npm run analysis:noise` measures whole deals.
 */
import { describe, expect, it } from 'vitest'
import { SAMPLES } from '../analysisMethod'
import { analyzeCards } from '../cardAnalysis'
import { DEFAULT_SEATING as SEATING } from '../players'
import { reviewDeal } from '../review'
import { simulateDeals } from './simulatedDeals'

const DEALS = 16
const FROM = 16
/** Share of the cards that must keep their quality from one draw to the other */
const FLOOR = 0.88
/** Points of odds a draw may be off by, on average, when the contract is close to even */
const OFF = 6.5

describe('the luck of the draw', () => {
  it('leaves most judgements as they are, and the odds right to a few points', () => {
    const only = [...Array(32).keys()].slice(FROM)
    const pairs = simulateDeals(DEALS).flatMap(({ events }) => {
      const deal = reviewDeal(events, 1, SEATING)!
      const [a, b] = [1, 2].map((seed) => analyzeCards(deal, SEATING, { samples: SAMPLES, seed, only }))
      return a.flatMap((card, i) => (card.quality === 'forced' ? [] : [[card, b[i]]]))
    })
    const kept = pairs.filter(([a, b]) => a.quality === b.quality).length / pairs.length
    expect(kept).toBeGreaterThan(FLOOR)

    const even = pairs.filter(([a, b]) => Math.abs((a.oddsAfter + b.oddsAfter) / 2 - 50) < 20)
    expect(even.length).toBeGreaterThan(15)
    // Two draws, each off by as much: their difference has twice the variance of one.
    const off = Math.sqrt(
      even.reduce((sum, [a, b]) => sum + (a.oddsAfter - b.oddsAfter) ** 2, 0) / even.length / 2,
    )
    expect(off).toBeLessThan(OFF)
  }, 60_000)
})
