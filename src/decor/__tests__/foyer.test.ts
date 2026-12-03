import { describe, expect, it } from 'vitest'
import { BEER_FLOOR, MAX_BUTTS, beerLevel, buttCount } from '../foyer'

describe('beerLevel', () => {
  it('pours every glass full before the first deal and at the first one', () => {
    for (const seat of [0, 1, 2, 3]) {
      expect(beerLevel(0, seat)).toBe(1)
      expect(beerLevel(1, seat)).toBe(1)
    }
  })

  it('lowers each glass at every deal, each player at a pace of their own', () => {
    for (const seat of [0, 1, 2, 3]) {
      for (let deal = 2; deal <= 12; deal++) {
        expect(beerLevel(deal, seat)).toBeLessThan(beerLevel(deal - 1, seat))
      }
    }
    const atDeal6 = [0, 1, 2, 3].map((seat) => beerLevel(6, seat))
    expect(new Set(atDeal6).size).toBe(4)
  })

  it('leaves the last sip in the glass, however long the game', () => {
    for (const seat of [0, 1, 2, 3]) {
      expect(beerLevel(40, seat)).toBe(BEER_FLOOR)
      expect(beerLevel(14, seat)).toBeGreaterThanOrEqual(BEER_FLOOR)
    }
  })

  it('serves the same glass on every screen: the level depends on the deal and the seat only', () => {
    expect(beerLevel(7, 2)).toBe(beerLevel(7, 2))
    expect(beerLevel(7, 6)).toBe(beerLevel(7, 2))
  })
})

describe('buttCount', () => {
  it('starts the game on an empty ashtray', () => {
    expect(buttCount(0)).toBe(0)
    expect(buttCount(1)).toBe(0)
  })

  it('adds a butt at every deal after the first, up to a full ashtray', () => {
    expect(buttCount(2)).toBe(1)
    expect(buttCount(5)).toBe(4)
    expect(buttCount(40)).toBe(MAX_BUTTS)
  })
})
