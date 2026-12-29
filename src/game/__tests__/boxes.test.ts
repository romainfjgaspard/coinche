import { describe, expect, it } from 'vitest'
import { axisScale, boxStats, positionOn, quantile } from '../boxes'

describe('quartiles', () => {
  it('interpolates between the two nearest ranks', () => {
    const s = [1, 2, 3, 4]
    expect(quantile(s, 0)).toBe(1)
    expect(quantile(s, 0.25)).toBe(1.75)
    expect(quantile(s, 0.5)).toBe(2.5)
    expect(quantile(s, 0.75)).toBe(3.25)
    expect(quantile(s, 1)).toBe(4)
  })

  it('gives minimum, quartiles, median, maximum, mean and count, in any order', () => {
    expect(boxStats([30, -10, 10, 0, 20])).toEqual({
      n: 5,
      min: -10,
      q1: 0,
      median: 10,
      q3: 20,
      max: 30,
      mean: 10,
    })
  })

  it('collapses the box of a single value onto it', () => {
    expect(boxStats([-24])).toEqual({ n: 1, min: -24, q1: -24, median: -24, q3: -24, max: -24, mean: -24 })
  })

  it('has no box for no value', () => {
    expect(boxStats([])).toBeNull()
  })
})

describe('the common axis', () => {
  it('puts zero on the axis, even when every value is on one side', () => {
    const a = axisScale([12, 37, 58])
    expect(a.min).toBe(0)
    expect(a.ticks).toContain(0)
    expect(a.max).toBeGreaterThanOrEqual(58)
  })

  it('rounds the ends outwards to the smallest step that keeps nine graduations at most', () => {
    // A step of 5 would need eleven graduations, from −35 to +15.
    expect(axisScale([-33, 12])).toEqual({ min: -40, max: 20, ticks: [-40, -30, -20, -10, 0, 10, 20] })
    expect(axisScale([-90, 85])).toEqual({
      min: -100,
      max: 100,
      ticks: [-100, -75, -50, -25, 0, 25, 50, 75, 100],
    })
  })

  it('takes finer steps for values of a few points', () => {
    const steps = [0.5, 1, 2, 5]
    expect(axisScale([1, 4.57], steps)).toEqual({ min: 0, max: 5, ticks: [0, 1, 2, 3, 4, 5] })
    expect(axisScale([1, 3.2], steps)).toEqual({ min: 0, max: 3.5, ticks: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] })
    expect(axisScale([1, 13], steps).ticks).toEqual([0, 2, 4, 6, 8, 10, 12, 14])
  })

  it('runs from −10 to +10 with no value, or only zeros', () => {
    expect(axisScale([])).toEqual({ min: -10, max: 10, ticks: [-10, 0, 10] })
    expect(axisScale([0, 0])).toEqual({ min: -10, max: 10, ticks: [-10, 0, 10] })
  })
})

describe('positions on the axis', () => {
  it('goes from 0 at the left end to 100 at the right end', () => {
    const a = axisScale([-40, 20])
    expect(positionOn(a, a.min)).toBe(0)
    expect(positionOn(a, a.max)).toBe(100)
    expect(positionOn(a, 0)).toBeCloseTo((100 * 40) / 60)
  })
})
