import { describe, expect, it } from 'vitest'
import { largestRemainder, rowShares, shareLabel } from '../gridShares'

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

describe('the percentages of a row', () => {
  it('without an outcome, only shares all the entries', () => {
    expect(rowShares([1, 1, 1])).toEqual({ all: [34, 33, 33], wins: [], losses: [] })
  })

  it('splits a tier of two contracts out of eight, one made and one failed, into 13 and 12', () => {
    const { all, wins, losses } = rowShares([2, 6], [1, 6])
    expect(all).toEqual([25, 75])
    expect(wins[0] + losses[0]).toBe(25)
    expect([wins[0], losses[0]].sort()).toEqual([12, 13])
    expect(losses[1]).toBe(0)
  })

  it('makes the made cells add up to the success rate of the row', () => {
    // 7 contracts, 4 made: 57 % made, 43 % failed.
    const { all, wins, losses } = rowShares([3, 2, 2], [2, 1, 1])
    expect(sum(all)).toBe(100)
    expect(sum(wins)).toBe(57)
    expect(sum(losses)).toBe(43)
  })

  it('keeps an all-made cell whole, and an all-failed cell empty of made', () => {
    const { all, wins, losses } = rowShares([1, 1, 1], [1, 0, 1])
    expect(wins[0]).toBe(all[0])
    expect(wins[1]).toBe(0)
    expect(losses[1]).toBe(all[1])
    expect(losses[2]).toBe(0)
  })

  it('on any row: 100 in all, made plus failed make all, each cell within a point of its share', () => {
    // A small deterministic generator: the same rows at every run.
    let seed = 12345
    const random = (n: number): number => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) % n
    }
    for (let run = 0; run < 2000; run++) {
      const counts = Array.from({ length: 1 + random(12) }, () => (random(4) ? random(30) : 0))
      const wins = counts.map((c) => random(c + 1))
      const total = sum(counts)
      const { all, wins: won, losses: lost } = rowShares(counts, wins)
      if (!total) {
        expect(sum(all)).toBe(0)
        continue
      }
      expect(sum(all)).toBe(100)
      counts.forEach((c, i) => {
        const exactWon = (100 * wins[i]) / total
        const exactLost = (100 * (c - wins[i])) / total
        expect(won[i] + lost[i]).toBe(all[i])
        expect(Math.abs(all[i] - (100 * c) / total)).toBeLessThan(1)
        expect(Math.abs(won[i] - exactWon)).toBeLessThan(1)
        expect(Math.abs(lost[i] - exactLost)).toBeLessThan(1)
      })
      // The made cells add up to the rounded success rate, or miss it by one point when
      // the two rules above leave no other choice.
      const rate = largestRemainder([sum(wins), total - sum(wins)])[0]
      expect(Math.abs(sum(won) - rate)).toBeLessThanOrEqual(1)
    }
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
