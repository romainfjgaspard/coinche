import { describe, expect, it } from 'vitest'
import { type BiddingEntry, apply, newBidding } from '../../game/bidding'
import type { Seating } from '../../game/players'
import { coincheFacts, enculetteFacts, fitIn } from '../tableScene'

const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const bids = (entries: BiddingEntry[]) =>
  entries.reduce((state, entry) => apply(state, entry), newBidding('roux', SEATING))
const made80 = bids([
  { kind: 'pass', player: 'romain' },
  { kind: 'contract', player: 'benel', value: 80, suit: 'h' },
  { kind: 'pass', player: 'viv' },
  { kind: 'pass', player: 'roux' },
  { kind: 'pass', player: 'romain' },
])
const base = {
  phase: 'playing' as const,
  dealNumber: 5,
  scores: [340, 260] as [number, number],
  seating: SEATING,
  me: 'viv',
  bidding: made80,
  dealScores: null,
  winner: null,
}

describe('coincheFacts', () => {
  it('seats the four players around me, each with their seat at the table', () => {
    expect(coincheFacts(base).seats).toEqual([
      { seat: 'me', index: 2 },
      { seat: 'left', index: 3 },
      { seat: 'top', index: 0 },
      { seat: 'right', index: 1 },
    ])
  })

  it('gives the two sides, mine first, with their scores', () => {
    expect(coincheFacts(base).sides).toEqual([
      { label: 'Nous', tone: 'us', score: 340, seat: null, initials: 'VIV ROM' },
      { label: 'Eux', tone: 'them', score: 260, seat: null, initials: 'ROU BEN' },
    ])
    expect(coincheFacts({ ...base, me: 'benel' }).sides.map((s) => s.score)).toEqual([260, 340])
  })

  it('lays the stake of the contract, by the seat of its taker', () => {
    expect(coincheFacts(base).stake).toEqual({ value: 80, multiplier: 1, taker: 'right' })
    expect(coincheFacts({ ...base, me: 'romain' }).stake?.taker).toBe('left')
  })

  it('lays no stake before the contract falls', () => {
    expect(coincheFacts({ ...base, phase: 'bidding', bidding: bids([]) }).stake).toBeNull()
    expect(coincheFacts({ ...base, phase: 'lobby', bidding: null }).stake).toBeNull()
  })

  it('names the side that scored the deal, once it is counted', () => {
    expect(coincheFacts(base).dealWinner).toBeNull()
    const down = { ...base, phase: 'scoring' as const, dealScores: [160, 0] as [number, number] }
    expect(coincheFacts(down).dealWinner).toBe(0)
    expect(coincheFacts({ ...down, me: 'benel' }).dealWinner).toBe(1)
  })

  it('names the side that won the game, once it is over', () => {
    expect(coincheFacts(base).winners).toEqual([])
    const over = { ...base, phase: 'finished' as const, winner: 0 as const }
    expect(coincheFacts(over).winners).toEqual([0])
    expect(coincheFacts({ ...over, me: 'benel' }).winners).toEqual([1])
  })

  it('signs each side with the initials of its players, from their names', () => {
    const names = { romain: 'Romain', benel: 'Bénel', viv: 'Viv', roux: 'Roux' }
    expect(coincheFacts({ ...base, names }).sides.map((s) => s.initials)).toEqual(['VIV ROM', 'ROU BEN'])
  })

  it('counts the falls of the game, none by default', () => {
    expect(coincheFacts(base).falls).toBe(0)
    expect(coincheFacts({ ...base, falls: 2 }).falls).toBe(2)
  })
})

describe('enculetteFacts', () => {
  const enc = {
    phase: 'playing' as const,
    dealNumber: 3,
    seating: ['romain', 'benel', 'viv'] as [string, string, string],
    me: 'benel',
    totals: { romain: 120, benel: 102, viv: 102 },
    names: { romain: 'Romain', benel: 'Benel', viv: 'Viv' } as Record<string, string>,
    winners: [] as string[],
  }

  it('seats me and the two others on my left and my right', () => {
    expect(enculetteFacts(enc).seats).toEqual([
      { seat: 'me', index: 1 },
      { seat: 'left', index: 2 },
      { seat: 'right', index: 0 },
    ])
  })

  it('gives one side per player, each at their seat, and never a stake', () => {
    const facts = enculetteFacts(enc)
    expect(facts.sides).toEqual([
      { label: 'Benel', tone: 'player', score: 102, seat: 'me', initials: 'BEN' },
      { label: 'Viv', tone: 'player', score: 102, seat: 'left', initials: 'VIV' },
      { label: 'Romain', tone: 'player', score: 120, seat: 'right', initials: 'ROM' },
    ])
    expect(facts.stake).toBeNull()
    expect(facts.falls).toBe(0)
    expect(facts.dealWinner).toBeNull()
    expect(facts.players).toBe(3)
  })

  it('names the players who won the game, by their side', () => {
    expect(enculetteFacts(enc).winners).toEqual([])
    expect(enculetteFacts({ ...enc, phase: 'finished', winners: ['viv', 'benel'] }).winners).toEqual([0, 1])
  })
})

describe('fitIn', () => {
  const glass = { wished: 24, least: 18, width: 1, height: 1.6 }

  it('lays an object at the size wished when the place is roomy', () => {
    expect(fitIn({ x: 4, y: 10, w: 40, h: 60 }, glass)).toBe(24)
  })

  it('shrinks it to the place, by its width or its height', () => {
    expect(fitIn({ x: 4, y: 10, w: 20, h: 60 }, glass)).toBe(20)
    expect(fitIn({ x: 4, y: 10, w: 40, h: 32 }, glass)).toBe(20)
  })

  it('leaves it out when it would be too small, or the place reaches out of the surface', () => {
    expect(fitIn({ x: 4, y: 10, w: 12, h: 60 }, glass)).toBeNull()
    expect(fitIn({ x: 4, y: -6, w: 40, h: 60 }, glass)).toBeNull()
    expect(fitIn({ x: -2, y: 10, w: 40, h: 60 }, glass)).toBeNull()
  })
})
