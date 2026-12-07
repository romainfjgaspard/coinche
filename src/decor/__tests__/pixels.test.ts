import { describe, expect, it } from 'vitest'
import {
  GLYPH_HEIGHT,
  bandRuns,
  grow,
  halo,
  mergeRuns,
  pixelText,
  scale2x,
  spriteRuns,
  spriteSize,
  svgOf,
} from '../pixels'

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

  it('stacks the same run on rows that follow into one rectangle, a card staying light', () => {
    const svg = svgOf(['xx.', 'xx.', 'xxy'], { x: '#ff0000', y: '#00ffff' })
    expect(svg.match(/<rect /g)).toHaveLength(2)
    expect(svg).toContain('<rect x="0" y="0" width="2" height="3" fill="#ff0000"/>')
  })
})

describe('scale2x', () => {
  it('doubles every pixel of a straight shape', () => {
    expect(scale2x(['x.', '..'])).toEqual(['xx..', 'xx..', '....', '....'])
    expect(scale2x(['x', 'x'])).toEqual(['xx', 'xx', 'xx', 'xx'])
  })

  it('rounds the outer corners of a block, the empty beyond it meeting there', () => {
    expect(scale2x(['ab', 'cd'])).toEqual(['.ab.', 'aabb', 'ccdd', '.cd.'])
  })

  it('rounds a staircase instead of doubling its steps', () => {
    // A diagonal of x on the empty: Scale2x fills the inner corner of each step.
    expect(scale2x(['x..', '.x.', '..x'])).toEqual([
      'xx....',
      'xxx...',
      '.xxx..',
      '..xxx.',
      '...xxx',
      '....xx',
    ])
  })

  it('keeps the size twice over, whatever the sprite', () => {
    const sprite = ['.xx.', 'x..x', 'xxxx']
    expect(spriteSize(scale2x(sprite))).toEqual({ w: 8, h: 6 })
  })
})

describe('halo', () => {
  it('rings a sprite with one pixel of glow where it was empty, the sprite one pixel wider each side', () => {
    expect(halo(['x'], 'g')).toEqual(['.g.', 'gxg', '.g.'])
  })

  it('leaves the sprite itself as it was', () => {
    expect(halo(['xy', '.x'], 'g')).toEqual(['.gg.', 'gxyg', '.gxg', '..g.'])
  })
})

describe('mergeRuns', () => {
  it('stacks the same run of consecutive rows into one rectangle', () => {
    expect(mergeRuns(spriteRuns(['x.x', 'x.x', 'xxx']))).toEqual([
      { x: 0, y: 0, w: 1, h: 2, c: 'x' },
      { x: 2, y: 0, w: 1, h: 2, c: 'x' },
      { x: 0, y: 2, w: 3, h: 1, c: 'x' },
    ])
  })
})

describe('bandRuns', () => {
  const cells = (runs: { x: number; y: number; w: number; h: number }[]) => {
    const set = new Set<string>()
    for (const r of runs)
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) set.add(`${x},${y}`)
    return set
  }

  it('draws a square ring one pixel thick', () => {
    const ring = cells(bandRuns({ x: 0, y: 0, w: 4, h: 3, r: 0 }, { x: 1, y: 1, w: 2, h: 1, r: 0 }, 'p'))
    expect(ring.size).toBe(10)
    expect(ring.has('1,1')).toBe(false)
  })

  it('rounds its corners in steps, the same at the four corners', () => {
    const outer = { x: 0, y: 0, w: 20, h: 12, r: 5 }
    const ring = cells(bandRuns(outer, grow(outer, -1), 'p'))
    expect(ring.has('0,0')).toBe(false)
    expect(ring.has('0,6')).toBe(true)
    for (const key of ring) {
      const [x, y] = key.split(',').map(Number)
      expect(ring.has(`${19 - x},${y}`)).toBe(true)
      expect(ring.has(`${x},${11 - y}`)).toBe(true)
    }
  })

  it('leaves no gap in a ring, each pixel touching the next one', () => {
    const outer = { x: 0, y: 0, w: 30, h: 16, r: 7 }
    const ring = cells(bandRuns(outer, grow(outer, -1), 'p'))
    for (const key of ring) {
      const [x, y] = key.split(',').map(Number)
      const near = [-1, 0, 1]
        .flatMap((dx) => [-1, 0, 1].map((dy) => `${x + dx},${y + dy}`))
        .filter((k) => k !== key)
      expect(near.filter((k) => ring.has(k)).length).toBeGreaterThanOrEqual(2)
    }
  })

  it('fills a rounded rectangle without an inner one', () => {
    expect(cells(bandRuns({ x: 1, y: 1, w: 3, h: 2, r: 0 }, null, 'p')).size).toBe(6)
  })
})

describe('grow', () => {
  it('grows a rounded rectangle all round, its rounding with it, never below none', () => {
    expect(grow({ x: 4, y: 4, w: 10, h: 6, r: 2 }, 2)).toEqual({ x: 2, y: 2, w: 14, h: 10, r: 4 })
    expect(grow({ x: 4, y: 4, w: 10, h: 6, r: 2 }, -3)).toEqual({ x: 7, y: 7, w: 4, h: 0, r: 0 })
  })
})

describe('the plus sign of the pixel font', () => {
  it('stays a cross once refined by Scale2x: its arms reach the edges', () => {
    const plus = scale2x(pixelText('+', 'x'))
    expect(plus[0]).toBe('....xx....')
    expect(plus.at(-1)).toBe('....xx....')
    expect(plus.map((row) => row[0]).join('')).toBe('....xx....')
  })
})
