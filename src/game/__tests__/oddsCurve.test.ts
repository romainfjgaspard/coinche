import { describe, expect, it } from 'vitest'
import type { JudgedCard, Option } from '../cardAnalysis'
import { oddsCurve } from '../oddsCurve'

/** A judged card with the odds of its options, the best one for its player first. */
const card = (oddsAfter: number, odds: number[]): JudgedCard =>
  ({ oddsAfter, options: odds.map((o) => ({ odds: o }) as Option) }) as JudgedCard
const forced = card(-1, [])

describe('the curve of the odds', () => {
  it('starts flat when a defender leads his best card, the one that leaves the contract the least', () => {
    expect(oddsCurve([card(40, [40, 48, 61]), card(45, [45, 30])])).toEqual([40, 40, 45])
  })

  it('starts from what the best card left when the first one is not it, on either side', () => {
    expect(oddsCurve([card(61, [40, 48, 61])])).toEqual([40, 61])
    expect(oddsCurve([card(30, [55, 30])])).toEqual([55, 30])
  })

  it('stays level on a forced card, first or not', () => {
    expect(oddsCurve([forced, card(55, [55, 30]), forced])).toEqual([55, 55, 55, 55])
  })

  it('has nothing to say when every card was forced', () => {
    expect(oddsCurve([forced])).toEqual([50, 50])
  })
})
