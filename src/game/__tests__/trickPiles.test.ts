import { describe, expect, it } from 'vitest'
import type { PlayerId, Seating } from '../players'
import { teamOfPlayer } from '../players'
import { pileOwner, trickPiles } from '../trickPiles'

const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const team = (p: PlayerId) => teamOfPlayer(p, SEATING)
const self = (p: PlayerId) => p

describe('trickPiles', () => {
  it('lays nothing before the first trick is gathered', () => {
    expect(trickPiles([], team)).toEqual([])
  })

  it('makes one pile per team, in front of whoever of the team took its first trick', () => {
    const piles = trickPiles(['viv', 'benel', 'romain', 'roux', 'viv'], team)
    expect(piles).toEqual([
      { owner: 'viv', count: 3 },
      { owner: 'benel', count: 2 },
    ])
  })

  it('keeps the pile in front of its first taker, whoever of the team takes the next ones', () => {
    const piles = trickPiles(['romain', 'viv', 'viv', 'viv'], team)
    expect(piles).toEqual([{ owner: 'romain', count: 4 }])
  })

  it('gathers a whole deal: eight tricks in all, a capot in a single pile', () => {
    const deal: PlayerId[] = ['romain', 'viv', 'viv', 'benel', 'romain', 'romain', 'romain', 'romain']
    const piles = trickPiles(deal, team)
    expect(piles.reduce((n, p) => n + p.count, 0)).toBe(8)
    expect(trickPiles(Array<PlayerId>(8).fill('roux'), team)).toEqual([{ owner: 'roux', count: 8 }])
  })

  it('makes one pile per player at the enculette', () => {
    expect(trickPiles(['benel', 'viv', 'benel', 'romain'], self)).toEqual([
      { owner: 'benel', count: 2 },
      { owner: 'viv', count: 1 },
      { owner: 'romain', count: 1 },
    ])
  })
})

describe('pileOwner', () => {
  it('sends the first trick of a team to the one who took it', () => {
    expect(pileOwner(['romain'], 'benel', team)).toBe('benel')
  })

  it("sends a team's next tricks to the pile of its first taker", () => {
    expect(pileOwner(['viv', 'benel'], 'romain', team)).toBe('viv')
    expect(pileOwner(['viv', 'benel'], 'roux', team)).toBe('benel')
  })

  it('agrees with the piles once the trick is gathered', () => {
    const before: PlayerId[] = ['benel', 'viv', 'roux']
    for (const winner of SEATING) {
      const owner = pileOwner(before, winner, team)
      const pile = trickPiles([...before, winner], team).find((p) => p.owner === owner)
      expect(pile).toBeDefined()
    }
  })
})
