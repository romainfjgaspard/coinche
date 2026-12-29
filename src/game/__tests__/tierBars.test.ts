import { describe, expect, it } from 'vitest'
import { LEAST_ENTRIES_FOR_SCALE, type TierEntries, tierBars } from '../tierBars'

/** A player with twenty contracts: ten at the first tier, six and four at the next ones. */
const REGULAR: TierEntries = { won: [8, 3, 0], lost: [2, 3, 4], said: [20, 10, 10] }

describe('the bars without the announcements', () => {
  it('share out what was played, the highest bar taking the whole height', () => {
    const [row] = tierBars([REGULAR], false)
    expect(row.map((b) => b.won + b.lost)).toEqual([1, 0.6, 0.4])
    expect(row[0]).toEqual({ said: 0, won: 0.8, lost: 0.2, rate: 80 })
  })

  it('write the share won at each tier, and nothing where nothing was played', () => {
    const [row] = tierBars([{ won: [2, 0, 0], lost: [1, 5, 0] }], false)
    expect(row.map((b) => b.rate)).toEqual([67, 0, null])
  })

  it('compare players whatever the number of games: ten times as many contracts draw the same bars', () => {
    const more = { won: REGULAR.won.map((n) => 10 * n), lost: REGULAR.lost.map((n) => 10 * n) }
    const [one, ten] = tierBars([REGULAR, more], false)
    ten.forEach((b, i) => {
      expect(b.won).toBeCloseTo(one[i].won)
      expect(b.lost).toBeCloseTo(one[i].lost)
    })
  })
})

describe('the bars with the announcements', () => {
  it('put what is played inside what is announced, on the same scale', () => {
    const [row] = tierBars([REGULAR], true)
    expect(row.map((b) => b.said)).toEqual([1, 0.5, 0.5])
    expect(row[0].won + row[0].lost).toBeCloseTo(0.5)
    for (const b of row) expect(b.won + b.lost).toBeLessThanOrEqual(b.said)
  })

  it('never let a contract stick out of them, when a game was archived without its announcements', () => {
    const [row] = tierBars([{ won: [3, 1], lost: [1, 0], said: [2, 6] }], true)
    expect(row[0].won + row[0].lost).toBeCloseTo(row[0].said)
  })
})

describe('the common scale', () => {
  it('is set by the rows with enough entries: a guest with one contract does not flatten the others', () => {
    const guest: TierEntries = { won: [0, 1, 0], lost: [0, 0, 0] }
    const [regular, one] = tierBars([REGULAR, guest], false)
    expect(regular[0].won + regular[0].lost).toBe(1)
    expect(one[1].won).toBe(1)
  })

  it('is set by every row when none has enough of them', () => {
    const few = LEAST_ENTRIES_FOR_SCALE - 1
    const [a, b] = tierBars(
      [
        { won: [few, 0], lost: [0, 0] },
        { won: [1, 1], lost: [0, 0] },
      ],
      false,
    )
    expect(a[0].won).toBe(1)
    expect(b[0].won).toBe(0.5)
  })

  it('draws nothing for a row without entries', () => {
    expect(tierBars([{ won: [0, 0], lost: [0, 0], said: [0, 0] }], true)[0]).toEqual([
      { said: 0, won: 0, lost: 0, rate: null },
      { said: 0, won: 0, lost: 0, rate: null },
    ])
    expect(tierBars([], true)).toEqual([])
  })
})
