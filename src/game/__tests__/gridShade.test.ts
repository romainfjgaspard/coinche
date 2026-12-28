import { describe, expect, it } from 'vitest'
import {
  INK_CONTRAST,
  EMPTY_CELL,
  FAINTEST,
  LIGHT_INK,
  contrastRatio,
  intensities,
  percentLabel,
  shadeOf,
} from '../gridShade'

describe('intensities', () => {
  const grid = [
    [10, 30, 0],
    [20, 10, 0],
  ]

  it('on the table scale, divides each cell by the largest cell of the grid', () => {
    expect(intensities(grid, 'table')).toEqual([
      [1 / 3, 1, 0],
      [2 / 3, 1 / 3, 0],
    ])
  })

  it('per column, stretches the tint from the smallest to the largest cell of each column', () => {
    const levels = intensities(
      [
        [10, 30, 0],
        [20, 10, 0],
        [30, 20, 5],
      ],
      'column',
    )
    expect(levels.map((row) => row[0])).toEqual([FAINTEST, 0.5, 1])
    expect(levels.map((row) => row[1])).toEqual([1, FAINTEST, 0.5])
  })

  it('per column, a column from 10 to 30 % spans the whole range of tints', () => {
    const [low, high] = intensities([[10], [30]], 'column').map((row) => row[0])
    expect(low).toBe(FAINTEST)
    expect(high).toBe(1)
  })

  it('per column, the smallest cell keeps a tint, an empty cell stays empty', () => {
    const levels = intensities([[2], [0], [8]], 'column')
    expect(levels[0][0]).toBeGreaterThan(0)
    expect(levels[1][0]).toBe(0)
  })

  it('per column, a column whose cells are all equal is full', () => {
    expect(intensities([[4, 0.5]], 'column')).toEqual([[1, 1]])
    expect(intensities([[7], [7]], 'column')).toEqual([[1], [1]])
  })

  it('leaves an empty grid, or an empty column, at zero', () => {
    expect(intensities([], 'table')).toEqual([])
    expect(intensities([[0, 0]], 'table')).toEqual([[0, 0]])
    expect(intensities([[0], [0]], 'column')).toEqual([[0], [0]])
  })
})

describe('shadeOf', () => {
  it('leaves an empty cell uncoloured, in light ink', () => {
    expect(shadeOf(0, 'gold')).toEqual({ background: EMPTY_CELL, ink: LIGHT_INK })
  })

  it('tints with the hue of the outcome, more opaque as the intensity grows', () => {
    expect(shadeOf(0.2, 'gold').background).toMatch(/^rgba\(217,164,65,0\.\d\d\)$/)
    expect(shadeOf(1, 'green').background).toMatch(/^rgba\(82,168,132,/)
    expect(shadeOf(1, 'red').background).toMatch(/^rgba\(204,107,74,/)
    const alpha = (t: number): number => Number(/,([\d.]+)\)$/.exec(shadeOf(t, 'gold').background)![1])
    expect(alpha(0.2)).toBeLessThan(alpha(0.6))
    expect(alpha(0.6)).toBeLessThan(alpha(1))
  })

  it('keeps a faint tint for the smallest non-empty cell', () => {
    expect(shadeOf(0.001, 'gold').background).toBe('rgba(217,164,65,0.10)')
  })

  it('writes every percentage in light ink, readable at 4.5:1 on every tint', () => {
    for (const hue of ['gold', 'green', 'red'] as const)
      for (let t = 0.05; t <= 1; t += 0.05) {
        const { ink, background } = shadeOf(t, hue)
        expect(ink).toBe(LIGHT_INK)
        expect(contrastRatio(ink, background)).toBeGreaterThanOrEqual(INK_CONTRAST)
      }
  })

  it('stops each hue at the strongest tint the light ink allows', () => {
    for (const hue of ['gold', 'green', 'red'] as const) {
      const strongest = shadeOf(1, hue).background
      const alpha = Number(/,([\d.]+)\)$/.exec(strongest)![1])
      const darker = strongest.replace(/,[\d.]+\)$/, `,${(alpha + 0.01).toFixed(2)})`)
      expect(contrastRatio(LIGHT_INK, darker)).toBeLessThan(INK_CONTRAST)
    }
  })
})

describe('contrastRatio', () => {
  it('follows WCAG 2: black on white is 21, a colour on itself is 1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrastRatio('#d9a441', '#d9a441')).toBeCloseTo(1)
  })
})

describe('percentLabel', () => {
  it('writes the unit, and nothing for an empty cell', () => {
    expect(percentLabel(0)).toBe('')
    expect(percentLabel(12.4)).toBe('12\u00a0%')
    expect(percentLabel(100)).toBe('100\u00a0%')
  })

  it('writes « <1 % » under one percent', () => {
    expect(percentLabel(0.4)).toBe('<1\u00a0%')
    expect(percentLabel(0.99)).toBe('<1\u00a0%')
    expect(percentLabel(1)).toBe('1\u00a0%')
  })
})
