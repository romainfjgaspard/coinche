import { describe, expect, it } from 'vitest'
import type { PlayerId, Seating } from '../players'
import { teamPileOwner, trickPiles } from '../trickPiles'

/** Romain and Viv against Benel, on Romain's left, and Roux. */
const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const fromRomain = teamPileOwner('romain', SEATING)
const self = (p: PlayerId) => p

describe('teamPileOwner', () => {
  it("lays our team's pile in front of me, whoever of us takes a trick", () => {
    expect(fromRomain('romain')).toBe('romain')
    expect(fromRomain('viv')).toBe('romain')
  })

  it("lays the other team's pile in front of the opponent on my left, whoever of them takes a trick", () => {
    expect(fromRomain('benel')).toBe('benel')
    expect(fromRomain('roux')).toBe('benel')
  })

  it('takes my place from the seating: seen from Viv, her pile in front of her, theirs in front of Roux', () => {
    const fromViv = teamPileOwner('viv', SEATING)
    expect(fromViv('romain')).toBe('viv')
    expect(fromViv('benel')).toBe('roux')
  })
})

describe('trickPiles', () => {
  it('lays nothing before the first trick is gathered', () => {
    expect(trickPiles([], fromRomain)).toEqual([])
  })

  it('makes one pile per team at its fixed place, whichever team takes the first trick', () => {
    expect(trickPiles(['viv', 'benel', 'romain', 'roux', 'viv'], fromRomain)).toEqual([
      { owner: 'romain', count: 3 },
      { owner: 'benel', count: 2 },
    ])
    expect(trickPiles(['roux', 'viv'], fromRomain)).toEqual([
      { owner: 'benel', count: 1 },
      { owner: 'romain', count: 1 },
    ])
  })

  it('gathers a whole deal: eight tricks in all, a capot in a single pile', () => {
    const deal: PlayerId[] = ['romain', 'viv', 'viv', 'benel', 'romain', 'romain', 'romain', 'romain']
    expect(trickPiles(deal, fromRomain).reduce((n, p) => n + p.count, 0)).toBe(8)
    expect(trickPiles(Array<PlayerId>(8).fill('roux'), fromRomain)).toEqual([{ owner: 'benel', count: 8 }])
  })

  it('makes one pile per player at the enculette, in front of them', () => {
    expect(trickPiles(['benel', 'viv', 'benel', 'romain'], self)).toEqual([
      { owner: 'benel', count: 2 },
      { owner: 'viv', count: 1 },
      { owner: 'romain', count: 1 },
    ])
  })
})
