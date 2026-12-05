import { describe, expect, it } from 'vitest'
import { GLYPH_HEIGHT, pixelText, spriteRuns, spriteSize, svgOf } from '../pixels'

describe('spriteSize', () => {
  it('measures a sprite by its widest row and its rows', () => {
    expect(spriteSize(['x.x', 'xxxx', '.'])).toEqual({ w: 4, h: 3 })
    expect(spriteSize([])).toEqual({ w: 0, h: 0 })
  })
})

describe('spriteRuns', () => {
  it('draws each row as runs of one colour, the empty pixels left out', () => {
    expect(spriteRuns(['xx.yy', '.x...'])).toEqual([
      { x: 0, y: 0, w: 2, c: 'x' },
      { x: 3, y: 0, w: 2, c: 'y' },
      { x: 1, y: 1, w: 1, c: 'x' },
    ])
  })

  it('splits a run where the colour changes', () => {
    expect(spriteRuns(['xxy'])).toEqual([
      { x: 0, y: 0, w: 2, c: 'x' },
      { x: 2, y: 0, w: 1, c: 'y' },
    ])
  })
})

describe('pixelText', () => {
  it('writes every digit and letter in glyphs of the same height', () => {
    const text = pixelText('0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    expect(text).toHaveLength(GLYPH_HEIGHT)
    expect(new Set(text.map((row) => row.length)).size).toBe(1)
  })

  it('leaves a column between two glyphs, none after the last', () => {
    const one = spriteSize(pixelText('8')).w
    expect(spriteSize(pixelText('88')).w).toBe(2 * one + 1)
  })

  it('draws a glyph in the ink asked for', () => {
    const ink = new Set(pixelText('NOUS', 'p').join('').replaceAll('.', ''))
    expect([...ink]).toEqual(['p'])
  })

  it('reads lower case as upper case, accents without them, and an unknown sign as a space', () => {
    expect(pixelText('eux')).toEqual(pixelText('EUX'))
    expect(pixelText('É')).toEqual(pixelText('E'))
    expect(pixelText('#')).toEqual(pixelText(' '))
  })

  it('writes the times sign of a combo', () => {
    const times = pixelText('×')
    expect(times.join('')).toContain('x')
    expect(times).not.toEqual(pixelText(' '))
  })
})

describe('svgOf', () => {
  it('draws crisp pixels, one rectangle per run, in the palette', () => {
    const svg = svgOf(['xx.', '..y'], { x: '#ff0000', y: '#00ffff' })
    expect(svg).toContain('viewBox="0 0 3 2"')
    expect(svg).toContain('shape-rendering="crispEdges"')
    expect(svg.match(/<rect /g)).toHaveLength(2)
    expect(svg).toContain('fill="#ff0000"')
    expect(svg).toContain('fill="#00ffff"')
  })
})
