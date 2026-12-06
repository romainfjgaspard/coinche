import { describe, expect, it } from 'vitest'
import { EDGES } from '../catalog'
import { DRAWN_EDGES, EDGE_LOOKS, type Run } from '../edgeLooks'
import { JUNGLE_BAMBOO, RAIL_PICTURES } from '../pictures'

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
    expect(Object.keys(EDGE_LOOKS).sort()).toEqual([...DRAWN_EDGES, 'bamboo'].sort())
  })

  it('lays each texture over its own colour, shown until it is loaded', () => {
    const bases = DRAWN_EDGES.map((id) => EDGE_LOOKS[id].base)
    for (const base of bases) expect(base).toMatch(/^#[0-9a-f]{6}$/)
    expect(new Set(bases).size).toBe(bases.length)
  })

  it("runs the grain of the brass edge's drawn wood along each side: across the top and bottom, down the sides", () => {
    const [ax, ay] = frequencies(EDGE_LOOKS.brass.layers('x'))
    expect(ax).toBeLessThan(ay)
    const [bx, by] = frequencies(EDGE_LOOKS.brass.layers('y'))
    expect(bx).toBeGreaterThan(by)
    for (const run of RUNS)
      expect(count(EDGE_LOOKS.brass.sizes(run))).toBe(count(EDGE_LOOKS.brass.layers(run)))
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

  it('gives the same strings every time: the grain is drawn once, the same on every screen', () => {
    for (const id of DRAWN_EDGES) expect(EDGE_LOOKS[id].layers('x')).toBe(EDGE_LOOKS[id].layers('x'))
  })

  it('shows a pictured rail by its picture along each side, turned for the sides', () => {
    for (const id of ['walnut', 'oak', 'black-leather', 'burgundy-leather'] as const) {
      const look = EDGE_LOOKS[id]
      const picture = RAIL_PICTURES[id]
      expect(look.base).toBe(picture.base)
      expect(look.layers('x')).toBe(`url("/${picture.x}")`)
      expect(look.layers('y')).toBe(`url("/${picture.y}")`)
      for (const run of RUNS) expect(count(look.sizes(run))).toBe(1)
      expect(look.sizes('x')).toBe(`calc(var(--rim) * ${picture.tile}) calc(var(--rim) * ${picture.tile})`)
      expect(look.frame).toBeUndefined()
    }
    // A leather tile is four diamonds: one row of them runs along the rail.
    expect(RAIL_PICTURES['black-leather'].tile).toBe(4)
  })

  it("lays the Jungle's bamboo along each side, its canes a rail thick, a stretch of them long", () => {
    const look = EDGE_LOOKS.bamboo
    expect(look.base).toBe(JUNGLE_BAMBOO.base)
    expect(look.layers('x')).toBe(`url("/${JUNGLE_BAMBOO.x}")`)
    expect(look.layers('y')).toBe(`url("/${JUNGLE_BAMBOO.y}")`)
    expect(look.sizes('x')).toBe(`calc(var(--rim) * ${JUNGLE_BAMBOO.length}) var(--rim)`)
    expect(look.sizes('y')).toBe(`var(--rim) calc(var(--rim) * ${JUNGLE_BAMBOO.length})`)
    expect(look.lip).toBe(EDGE_LOOKS.walnut.lip)
  })

  it('pads the leathers and varnishes the woods', () => {
    expect(EDGE_LOOKS['black-leather'].bevel).toBe(EDGE_LOOKS['burgundy-leather'].bevel)
    expect(EDGE_LOOKS.walnut.bevel).toBe(EDGE_LOOKS.oak.bevel)
    expect(EDGE_LOOKS.walnut.bevel).not.toBe(EDGE_LOOKS['black-leather'].bevel)
  })

  it('frames the felt of the brass edge in pictured brass, around its drawn dark wood', () => {
    const look = EDGE_LOOKS.brass
    expect(look.layers('x')).toContain('data:image/svg+xml')
    expect(look.frame?.image).toBe('url("/decor/edges/brass.webp")')
    expect(look.lip).toBe(EDGE_LOOKS.walnut.lip)
  })
})
