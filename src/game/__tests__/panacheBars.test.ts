import { describe, expect, it } from 'vitest'
import { panacheBars } from '../panacheBars'
import type { Panache } from '../strength'

const p = (value: number | null, takes: number): Panache => ({ value, takes, made: 0 })
const line = (player: string, opening: Panache, support: Panache) => ({
  player,
  panache: { opening, support },
})

describe('the two bars of the panache', () => {
  const rows = panacheBars([
    line('romain', p(-4, 12), p(2, 11)),
    line('viv', p(16, 20), p(-30, 4)),
    line('benel', p(5, 6), p(null, 0)),
    line('roux', p(null, 0), p(null, 0)),
  ])

  it('keeps the players with a compared take, the measured ones by their panache at the opening', () => {
    expect(rows.map((r) => r.player)).toEqual(['viv', 'romain', 'benel'])
  })

  it('draws from the centre on one scale for both, from the measured panaches only', () => {
    // Viv's 16 is the widest measured one: half the track. Her −30 in support is not measured.
    expect(rows[0].opening).toMatchObject({ value: 16, takes: 20, measured: true, left: 50, width: 50 })
    expect(rows[1].opening).toMatchObject({ value: -4, measured: true, left: 37.5, width: 12.5 })
    expect(rows[1].support).toMatchObject({ value: 2, measured: true, left: 50, width: 6.25 })
  })

  it('says « not enough takes » under the threshold, with the count', () => {
    expect(rows[0].support).toMatchObject({ value: -30, takes: 4, measured: false, width: 0 })
    expect(rows[2].support).toMatchObject({ value: null, takes: 0, measured: false })
  })

  it('keeps a scale of at least ten points', () => {
    const [r] = panacheBars([line('romain', p(2, 10), p(null, 0))])
    expect(r.opening).toMatchObject({ left: 50, width: 10 })
  })
})
