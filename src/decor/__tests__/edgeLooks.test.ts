import { describe, expect, it } from 'vitest'
import { EDGES } from '../catalog'
import { DRAWN_EDGES, EDGE_LOOKS, type Run, edgeLook } from '../edgeLooks'
import { EDGE_PICTURES } from '../pictures'

/** The layers of a CSS list: its commas outside any parentheses, plus one. */
function count(css: string): number {
  let depth = 0
  let layers = 1
  for (const c of css) {
    if (c === '(') depth++
    else if (c === ')') depth--
    else if (c === ',' && depth === 0) layers++
  }
  return layers
}

const RUNS: readonly Run[] = ['x', 'y']
/** The base frequencies of the first fractal noise of a layer list, along x then y. */
function frequencies(layers: string): [number, number] {
  const m = /baseFrequency='([\d.]+) ([\d.]+)'/.exec(decodeURIComponent(layers))
  if (!m) throw new Error('no directed noise')
  return [Number(m[1]), Number(m[2])]
}

describe('edge looks', () => {
  it('draws every edge but the absence of one', () => {
    expect(DRAWN_EDGES).toEqual(EDGES.map((e) => e.id).filter((id) => id !== 'none'))
    expect(Object.keys(EDGE_LOOKS).sort()).toEqual([...DRAWN_EDGES].sort())
  })

  it("keeps today's colours under the textures: the walnut rim of Classic, the black rail of Poker", () => {
    expect(EDGE_LOOKS.walnut.base).toBe('#33241a')
    expect(EDGE_LOOKS['black-leather'].base).toBe('#141012')
    const bases = DRAWN_EDGES.map((id) => EDGE_LOOKS[id].base)
    for (const base of bases) expect(base).toMatch(/^#[0-9a-f]{6}$/)
    expect(new Set(bases).size).toBe(bases.length)
  })

  it('gives each side small drawn tiles, one size per layer, sized to the thickness of the rail', () => {
    for (const id of DRAWN_EDGES) {
      const look = EDGE_LOOKS[id]
      for (const run of RUNS) {
        const layers = look.layers(run)
        expect(layers).toContain('data:image/svg+xml')
        expect(layers).not.toMatch(/\.(webp|png|jpe?g)/)
        expect(count(look.sizes(run))).toBe(count(layers))
        expect(look.sizes(run)).toContain('var(--rim)')
      }
    }
  })

  it('runs the grain of the woods along each side: across the top and bottom, down the sides', () => {
    for (const id of ['walnut', 'oak', 'brass'] as const) {
      const [ax, ay] = frequencies(EDGE_LOOKS[id].layers('x'))
      expect(ax).toBeLessThan(ay)
      const [bx, by] = frequencies(EDGE_LOOKS[id].layers('y'))
      expect(bx).toBeGreaterThan(by)
    }
  })

  it('quilts the leathers: diamonds, their creases, a button at each crossing', () => {
    for (const id of ['black-leather', 'burgundy-leather'] as const) {
      for (const run of RUNS) {
        const svg = decodeURIComponent(EDGE_LOOKS[id].layers(run))
        expect(svg).toContain('<polygon')
        expect(svg).toContain('<circle')
        expect(svg).toContain('radialGradient')
      }
    }
  })

  it('gives every edge its relief: light on the outer arête, a shadow where it steps down to the felt', () => {
    for (const id of DRAWN_EDGES) {
      const look = EDGE_LOOKS[id]
      expect(look.bevel).toMatch(/inset 0 1px 0 rgba\(255, ?255, ?255/)
      expect(look.bevel).toContain('var(--rim)')
      expect(look.lip).toContain('rgba(0,0,0')
      expect(look.lip).not.toContain('inset')
    }
  })

  it('frames the felt in brass: a thin gold line on the inner edge of a dark wood', () => {
    expect(EDGE_LOOKS.brass.lip).toMatch(/#[def][0-9a-f]{5}/)
    expect(EDGE_LOOKS.brass.base).not.toBe(EDGE_LOOKS.walnut.base)
  })

  it('gives the same strings every time: the grain is drawn once, the same on every screen', () => {
    for (const id of DRAWN_EDGES) expect(EDGE_LOOKS[id].layers('x')).toBe(EDGE_LOOKS[id].layers('x'))
  })

  it('shows a pictured rail by its picture along each side, turned for the sides, the relief kept', () => {
    for (const id of ['walnut', 'oak', 'black-leather', 'burgundy-leather'] as const) {
      const look = edgeLook(id)
      const picture = EDGE_PICTURES[id]!
      expect(look.layers('x')).toBe(`url("/${picture.x}")`)
      expect(look.layers('y')).toBe(`url("/${picture.y}")`)
      for (const run of RUNS) expect(count(look.sizes(run))).toBe(1)
      expect(look.sizes('x')).toBe(`calc(var(--rim) * ${picture.tile}) calc(var(--rim) * ${picture.tile})`)
      expect(look.bevel).toBe(EDGE_LOOKS[id].bevel)
      expect(look.lip).toBe(EDGE_LOOKS[id].lip)
      expect(look.frame).toBeUndefined()
    }
    // A leather tile is four diamonds: one row of them runs along the rail.
    expect(EDGE_PICTURES['black-leather']!.tile).toBe(4)
  })

  it('keeps the drawn dark wood of brass around a frame of pictured brass', () => {
    const look = edgeLook('brass')
    expect(look.layers('x')).toBe(EDGE_LOOKS.brass.layers('x'))
    expect(look.frame?.image).toBe('url("/decor/edges/brass.webp")')
    expect(look.lip).not.toContain('#f4dd94')
  })
})
