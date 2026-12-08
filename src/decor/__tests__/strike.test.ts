import { describe, expect, it } from 'vitest'
import { approachFrom, durationOf, fistImpact, impactsOf, stampCenter } from '../strike'
import type { TableSpots } from '../tableScene'

const surface = { w: 390, h: 788 }
const spots: TableSpots = {
  unit: 1,
  seats: {
    me: { x: 4, y: 640, w: 34, h: 46 },
    top: { x: 120, y: 6, w: 32, h: 50 },
    left: { x: 6, y: 160, w: 40, h: 46 },
  },
  sides: [],
  board: null,
  pot: { x: 250, y: 48, w: 130, h: 160 },
  free: [],
  margins: [],
  beside: {},
  piles: {},
}

describe('the timing of a strike', () => {
  it('hits once for a coinche, twice for a surcoinche, all within about a second', () => {
    expect(impactsOf('coinche')).toHaveLength(1)
    expect(impactsOf('surcoinche')).toHaveLength(2)
    for (const kind of ['coinche', 'surcoinche'] as const) {
      expect(Math.max(...impactsOf(kind))).toBeLessThan(durationOf(kind))
      expect(durationOf(kind)).toBeLessThanOrEqual(1500)
    }
  })
})

describe('fistImpact', () => {
  it('lands the fist beside the place of the one who struck, where their name leaves room', () => {
    expect(fistImpact(spots, 'me', surface, 30)).toEqual({ x: 68, y: 663 })
    expect(fistImpact(spots, 'top', surface, 30)).toEqual({ x: 136, y: 86 })
    expect(fistImpact(spots, 'left', surface, 30)).toEqual({ x: 26, y: 130 })
  })

  it('lands it near their edge of the table when they have no place on it', () => {
    expect(fistImpact(spots, 'right', surface, 30)).toEqual({ x: 351, y: 394 })
  })
})

describe('approachFrom', () => {
  it('brings the fist in from the edge of the table nearest to where it lands', () => {
    expect(approachFrom({ x: 21, y: 663 }, surface)).toEqual({ x: -1, y: 0 })
    expect(approachFrom({ x: 136, y: 31 }, surface)).toEqual({ x: 0, y: -1 })
    expect(approachFrom({ x: 351, y: 394 }, surface)).toEqual({ x: 1, y: 0 })
    expect(approachFrom({ x: 200, y: 760 }, surface)).toEqual({ x: 0, y: 1 })
  })
})

describe('stampCenter', () => {
  it('stamps next to the contract, where the stake is laid', () => {
    expect(stampCenter(spots, surface, { w: 100, h: 40 })).toEqual({ x: 315, y: 128 })
  })

  it('keeps the whole stamp on the table', () => {
    expect(stampCenter(spots, surface, { w: 220, h: 40 })).toEqual({ x: 268, y: 128 })
    const low = { ...spots, pot: { x: 10, y: 770, w: 20, h: 10 } }
    expect(stampCenter(low, surface, { w: 100, h: 40 })).toEqual({ x: 62, y: 756 })
  })

  it('stamps in the upper middle of the table when no place is next to the contract', () => {
    expect(stampCenter({ ...spots, pot: null }, surface, { w: 100, h: 40 })).toEqual({ x: 195, y: 236 })
  })
})
