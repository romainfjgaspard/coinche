import { describe, expect, it } from 'vitest'
import { type BiddingEntry, type BiddingState, apply, newBidding } from '../../game/bidding'
import type { PlayerId, Seating } from '../../game/players'
import { RULES } from '../../game/rules'
import { pcRail } from '../ambiances/kit'
import { CHIP_VALUES, POKER_TABLE, chipStacks, potPiles, stakeOf } from '../poker'

describe('chipStacks', () => {
  it('uses chips of 500, 100, 50 and 10, the largest first', () => {
    expect(CHIP_VALUES).toEqual([500, 100, 50, 10])
  })

  it('breaks a score into as few chips as possible, one stack per value', () => {
    expect(chipStacks(940)).toEqual([
      { value: 500, count: 1 },
      { value: 100, count: 4 },
      { value: 10, count: 4 },
    ])
    expect(chipStacks(260)).toEqual([
      { value: 100, count: 2 },
      { value: 50, count: 1 },
      { value: 10, count: 1 },
    ])
    expect(chipStacks(2000)).toEqual([{ value: 500, count: 4 }])
  })

  it('adds up to the score, rounded down to ten (the enculette counts in units)', () => {
    for (const score of [0, 10, 80, 162, 345, 999, 1620]) {
      const total = chipStacks(score).reduce((sum, s) => sum + s.value * s.count, 0)
      expect(total).toBe(Math.floor(score / 10) * 10)
    }
  })

  it('lays no chip for nothing, nor for a score below zero', () => {
    expect(chipStacks(0)).toEqual([])
    expect(chipStacks(-40)).toEqual([])
  })
})

describe('potPiles', () => {
  it('lays the stake of the contract as one pile, the largest chips at the bottom', () => {
    expect(potPiles(80, 1)).toEqual([[50, 10, 10, 10]])
    expect(potPiles(250, 1)).toEqual([[100, 100, 50]])
  })

  it('doubles the pile at the coinche and quadruples it at the surcoinche', () => {
    expect(potPiles(80, 2)).toEqual([
      [50, 10, 10, 10],
      [50, 10, 10, 10],
    ])
    expect(potPiles(120, 4)).toHaveLength(4)
    for (const pile of potPiles(120, 4)) expect(pile).toEqual([100, 10, 10])
  })
})

describe('stakeOf', () => {
  const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
  const speak = (entries: BiddingEntry[]): BiddingState =>
    entries.reduce((state, entry) => apply(state, entry), newBidding('roux' as PlayerId, SEATING))
  const bid = (player: PlayerId, value: number): BiddingEntry => ({
    kind: 'contract',
    player,
    value,
    suit: 'h',
  })
  const pass = (player: PlayerId): BiddingEntry => ({ kind: 'pass', player })

  it('lays nothing while the bidding is open', () => {
    expect(stakeOf(speak([]))).toBeNull()
    expect(stakeOf(speak([bid('romain', 80), pass('benel')]))).toBeNull()
  })

  it('lays the contract once it falls', () => {
    const state = speak([bid('romain', 80), pass('benel'), pass('viv'), pass('roux')])
    expect(stakeOf(state)).toEqual({ value: 80, multiplier: 1, taker: 'romain' })
  })

  it('lays it as soon as it is coinched, doubled, then quadrupled at the surcoinche', () => {
    const coinched = [bid('romain', 80), pass('benel'), pass('viv'), { kind: 'coinche', player: 'roux' }]
    expect(stakeOf(speak(coinched as BiddingEntry[]))).toEqual({ value: 80, multiplier: 2, taker: 'romain' })
    const sur = [...coinched, { kind: 'surcoinche', player: 'romain' }]
    expect(stakeOf(speak(sur as BiddingEntry[]))).toEqual({ value: 80, multiplier: 4, taker: 'romain' })
  })

  it('counts a capot and a générale at their value in the rules', () => {
    const capot = speak([{ kind: 'capot', player: 'romain', declaration: 'h' }])
    expect(stakeOf(capot)?.value).toBe(RULES.capotValue)
    const generale = speak([{ kind: 'generale', player: 'romain', declaration: 'h' }])
    expect(stakeOf(generale)?.value).toBe(RULES.generaleValue)
  })

  it('lays nothing when everyone passes', () => {
    expect(stakeOf(speak([pass('romain'), pass('benel'), pass('viv'), pass('roux')]))).toBeNull()
  })
})

describe('POKER_TABLE', () => {
  it('pads its rail, outwards into the room and inwards over the felt, its line kept clear of it', () => {
    expect(POKER_TABLE).toMatchObject({
      corner: 160,
      blockInset: 100,
      line: 20,
      rail: { outward: 8, inward: 12 },
    })
    expect(POKER_TABLE.line! - POKER_TABLE.rail!.inward).toBeGreaterThanOrEqual(6)
  })
})

describe('pcRail', () => {
  it('thickens the rail of a padded table by its padding, at the layout scale', () => {
    expect(pcRail(16, 1, POKER_TABLE)).toEqual({ outward: 8, inward: 12, thickness: 36 })
    expect(pcRail(24, 1.5, POKER_TABLE)).toEqual({ outward: 12, inward: 18, thickness: 54 })
  })

  it("keeps today's rail elsewhere", () => {
    expect(pcRail(16, 1, undefined)).toEqual({ outward: 0, inward: 0, thickness: 16 })
    expect(pcRail(16, 1, { corner: 0, blockInset: 0 })).toEqual({ outward: 0, inward: 0, thickness: 16 })
  })
})
