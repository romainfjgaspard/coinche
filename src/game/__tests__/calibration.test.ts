import { describe, expect, it } from 'vitest'
import type { JudgedCard } from '../cardAnalysis'
import { type AnalysedDeal, calibrate } from '../calibration'
import { DEFAULT_SEATING } from '../players'

// Romain and Viv play together, Benel and Roux against them.
const card = (trick: number, player: string, oddsAfter: number, quality = 'good'): JudgedCard =>
  ({ trick, player, card: 'As', quality, oddsAfter, options: [] }) as unknown as JudgedCard

const deal = (made: boolean, judged: JudgedCard[], taker = 'romain'): AnalysedDeal => ({
  judged,
  taker,
  seating: DEFAULT_SEATING,
  made,
})

describe('the odds shown against what happened', () => {
  it('compares the mean odds after a card with the share of contracts made', () => {
    const { byTrick } = calibrate([
      deal(true, [card(1, 'romain', 60)]),
      deal(true, [card(1, 'romain', 40)]),
      deal(false, [card(1, 'romain', 20)]),
      deal(true, [card(1, 'romain', 80)]),
    ])
    expect(byTrick[0]).toMatchObject({
      trick: 1,
      judge: 'all',
      cards: 4,
      deals: 4,
      shown: 50,
      made: 75,
      gap: -25,
    })
  })

  it('tells the taker, the partner and the defence apart, whoever takes', () => {
    const { byTrick } = calibrate([
      deal(true, [card(1, 'romain', 50), card(1, 'viv', 60), card(1, 'benel', 30), card(1, 'roux', 40)]),
      deal(false, [card(1, 'roux', 10), card(1, 'romain', 90)], 'roux'),
    ])
    const of = (judge: string) => byTrick.find((r) => r.judge === judge)
    expect(of('taker')).toMatchObject({ cards: 2, shown: 30, made: 50 })
    expect(of('partner')).toMatchObject({ cards: 1, shown: 60, made: 100 })
    expect(of('defence')).toMatchObject({ cards: 3, shown: 160 / 3 })
    expect(of('all')).toMatchObject({ cards: 6, deals: 2 })
  })

  it('leaves the forced cards out, and the rows without a card', () => {
    const { byTrick, byOdds } = calibrate([deal(true, [card(1, 'romain', -1, 'forced'), card(3, 'viv', 70)])])
    expect(byTrick.map((r) => [r.trick, r.judge])).toEqual([
      [3, 'all'],
      [3, 'partner'],
    ])
    expect(byOdds).toHaveLength(1)
  })

  it('sorts the cards of the first four tricks by the odds shown, 100 % in the last band', () => {
    const { byOdds } = calibrate([
      deal(true, [card(1, 'romain', 0), card(2, 'viv', 9.9), card(4, 'benel', 10), card(4, 'roux', 100)]),
      deal(false, [card(3, 'romain', 90), card(5, 'romain', 0)]),
    ])
    expect(byOdds.map((r) => [r.from, r.to, r.cards])).toEqual([
      [0, 10, 2],
      [10, 30, 1],
      [90, 100, 2],
    ])
    expect(byOdds[2]).toMatchObject({ shown: 95, made: 50, deals: 2 })
  })

  it('gives a margin counted on deals: more cards of the same deals say nothing more', () => {
    const outcomes = [true, true, true, false, true, false, true, true]
    const one = calibrate(outcomes.map((m) => deal(m, [card(1, 'romain', 50)])))
    const four = calibrate(
      outcomes.map((m) =>
        deal(
          m,
          ['romain', 'viv', 'benel', 'roux'].map((p) => card(1, p, 50)),
        ),
      ),
    )
    expect(one.byTrick[0].margin).toBeCloseTo(four.byTrick[0].margin!, 9)
    // Six contracts made out of eight: 1.96 × √(8/7 × 8 × 0.75 × 0.25) / 8, in points.
    expect(one.byTrick[0].margin).toBeCloseTo(32.08, 1)
  })

  it('has no margin on a single deal', () => {
    expect(calibrate([deal(true, [card(1, 'romain', 50)])]).byTrick[0].margin).toBeNull()
  })
})
