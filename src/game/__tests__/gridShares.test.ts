import { describe, expect, it } from 'vitest'
import { largestRemainder, shareLabel } from '../gridShares'

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)

describe('largest remainder', () => {
  it('makes eight equal tiers add up to 100, where rounding each one alone gives 104', () => {
    const shares = largestRemainder([1, 1, 1, 1, 1, 1, 1, 1])
    expect(shares).toEqual([13, 13, 13, 13, 12, 12, 12, 12])
    expect(sum(shares)).toBe(100)
  })

  it('makes seven equal tiers add up to 100, where rounding each one alone gives 98', () => {
    const shares = largestRemainder([1, 1, 1, 1, 1, 1, 1])
    expect(shares).toEqual([15, 15, 14, 14, 14, 14, 14])
    expect(sum(shares)).toBe(100)
  })

  it('gives the missing points to the cells that were cut the most', () => {
    // 3, 2 and 1 out of 6 with one empty tier: 50, 33.3 and 16.7.
    expect(largestRemainder([3, 2, 0, 1])).toEqual([50, 33, 0, 17])
  })

  it('leaves whole shares alone and shares nothing of an empty row', () => {
    expect(largestRemainder([1, 3])).toEqual([25, 75])
    expect(largestRemainder([0, 0, 0])).toEqual([0, 0, 0])
    expect(largestRemainder([])).toEqual([])
  })
})

describe('the text of a cell', () => {
  it('writes the share, « <1 % » for entries that round to nothing, nothing for an empty cell', () => {
    expect(shareLabel(12, 3)).toBe('12\u00a0%')
    expect(shareLabel(0, 1)).toBe('<1\u00a0%')
    expect(shareLabel(0, 0)).toBe('')
    expect(shareLabel(100, 4)).toBe('100\u00a0%')
  })
})
