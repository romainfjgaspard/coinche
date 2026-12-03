import { describe, expect, it } from 'vitest'
import { FELTS } from '../catalog'
import { FELT_LOOKS, WEAVE, grain, seeded } from '../feltLooks'

describe('felt looks', () => {
  it("keeps today's green: the fine weave over the ambiance's own cloth, nothing more", () => {
    const green = FELT_LOOKS.green
    expect(green.cloth).toBeUndefined()
    expect(green.sizes).toBeUndefined()
    expect(green.markings).toBeUndefined()
    expect(green.layers('portrait')).toBe(
      'repeating-linear-gradient(45deg, rgba(255,255,255,.028) 0 2px, transparent 2px 5px),' +
        'repeating-linear-gradient(-45deg, rgba(0,0,0,.055) 0 2px, transparent 2px 5px)',
    )
    expect(green.layers('landscape')).toBe(WEAVE)
  })

  it('gives every other felt of the catalogue a cloth of its own', () => {
    const others = FELTS.filter((f) => f.id !== 'green').map((f) => FELT_LOOKS[f.id].cloth)
    for (const cloth of others) expect(cloth).toMatch(/^#[0-9a-f]{6}$/)
    expect(new Set(others).size).toBe(others.length)
  })

  it('draws the pitch on the football felt only, its mowed stripes across its length', () => {
    expect(FELTS.filter((f) => FELT_LOOKS[f.id].markings).map((f) => f.id)).toEqual(['football'])
    expect(FELT_LOOKS.football.layers('portrait')).toContain('repeating-linear-gradient(180deg')
    expect(FELT_LOOKS.football.layers('landscape')).toContain('repeating-linear-gradient(90deg')
  })

  it('makes a grain a stitched tile, so that it repeats without a seam', () => {
    const svg = decodeURIComponent(
      grain({ size: 64, frequency: 0.5, octaves: 2, rgb: [0, 0, 0], gain: 1, offset: 0 }),
    )
    expect(svg).toContain("width='64' height='64'")
    expect(svg).toContain("stitchTiles='stitch'")
  })

  it('draws the same spots and stars on every screen', () => {
    const a = seeded(7)
    const b = seeded(7)
    const draws = Array.from({ length: 5 }, () => a())
    expect(Array.from({ length: 5 }, () => b())).toEqual(draws)
    for (const x of draws) expect(x >= 0 && x < 1).toBe(true)
    expect(FELT_LOOKS.leopard.layers('portrait')).toBe(FELT_LOOKS.leopard.layers('portrait'))
  })
})
