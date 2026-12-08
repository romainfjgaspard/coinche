import { describe, expect, it } from 'vitest'
import { BEER_FLOOR, MAX_BUTTS, beerLevel, buttCount, glassOf } from '../foyer'
import type { TableFacts } from '../tableScene'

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

describe('glassOf', () => {
  /** Me and my partner against the two on my sides; the left one takes 80, coinched. */
  const facts: TableFacts = {
    players: 4,
    phase: 'playing',
    dealNumber: 6,
    seats: [
      { seat: 'me', index: 0 },
      { seat: 'left', index: 1 },
      { seat: 'top', index: 2 },
      { seat: 'right', index: 3 },
    ],
    sides: [
      { label: 'Nous', tone: 'us', score: 340, seat: null, initials: 'ROM VIV' },
      { label: 'Eux', tone: 'them', score: 260, seat: null, initials: 'BEN ROU' },
    ],
    stake: { value: 80, multiplier: 2, taker: 'left' },
    dealWinner: null,
    winners: [],
    falls: [0, 0],
    gathered: null,
  }
  const glasses = (f: TableFacts) => f.seats.map((s) => glassOf(f, s))

  it('pours each glass at the level of the deal while it is played', () => {
    expect(glasses(facts)).toEqual(
      facts.seats.map(({ index }) => ({ level: beerLevel(6, index), pour: 'sip' })),
    )
  })

  it('leaves every glass as it is when the taker makes the contract', () => {
    const made = { ...facts, phase: 'scoring' as const, dealWinner: 1 }
    expect(glasses(made).map((g) => g.pour)).toEqual(['sip', 'sip', 'sip', 'sip'])
  })

  it('empties the glass of the taker who falls, at once, until the next deal', () => {
    const fell = { ...facts, phase: 'scoring' as const, dealWinner: 0 }
    expect(glassOf(fell, { seat: 'left', index: 1 })).toEqual({ level: 0, pour: 'downed' })
    expect(glassOf(fell, { seat: 'right', index: 3 }).pour).toBe('sip')
    expect(
      glassOf(
        { ...fell, phase: 'bidding', dealNumber: 7, dealWinner: null, stake: null },
        { seat: 'left', index: 1 },
      ),
    ).toEqual({
      level: beerLevel(7, 1),
      pour: 'sip',
    })
  })

  it("makes the losers pay their round at the end of the game: the winners' glasses full", () => {
    const over = { ...facts, phase: 'finished' as const, dealWinner: 1, winners: [0] }
    expect(glasses(over).map((g) => g.pour)).toEqual(['round', 'sip', 'round', 'sip'])
    expect(glassOf(over, { seat: 'top', index: 2 }).level).toBe(1)
  })

  it('pours the round for the winners of the enculette, each player a side of their own', () => {
    const enc: TableFacts = {
      ...facts,
      players: 3,
      phase: 'finished',
      seats: [
        { seat: 'me', index: 0 },
        { seat: 'left', index: 1 },
        { seat: 'right', index: 2 },
      ],
      sides: [
        { label: 'Romain', tone: 'player', score: 402, seat: 'me', initials: 'ROM' },
        { label: 'Benel', tone: 'player', score: 520, seat: 'left', initials: 'BEN' },
        { label: 'Viv', tone: 'player', score: 380, seat: 'right', initials: 'VIV' },
      ],
      stake: null,
      winners: [2],
    }
    expect(glasses(enc).map((g) => g.pour)).toEqual(['sip', 'sip', 'round'])
  })
})
