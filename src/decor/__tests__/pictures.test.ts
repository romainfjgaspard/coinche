import { describe, expect, it } from 'vitest'
import { BACKS, EDGES, FELTS, resolveDecor } from '../catalog'
import { CHIP_VALUES } from '../poker'
import {
  BACK_PICTURES,
  BEER_END,
  CHIP_PICTURES,
  EDGE_PICTURES,
  FELT_PICTURES,
  FOAM_END,
  FOYER_PICTURES,
  MEDALLIONS,
  ambiancePictures,
  beerCut,
  picturesOf,
} from '../pictures'

const noTable = { namedTable: false }
const table = { namedTable: true }

describe('decor pictures', () => {
  it('gives a picture to the pieces retouched with ChatGPT, and only to them', () => {
    expect(Object.keys(FELT_PICTURES)).toEqual(['green', 'burgundy', 'midnight', 'black-gold'])
    expect(Object.keys(MEDALLIONS)).toEqual(['bar-green', 'bar-burgundy', 'bar-blue', 'bar-black'])
    expect(Object.keys(EDGE_PICTURES)).toEqual([
      'walnut',
      'oak',
      'black-leather',
      'burgundy-leather',
      'brass',
    ])
    expect(Object.keys(BACK_PICTURES)).toEqual([
      'red-lattice',
      'blue-lattice',
      'art-deco',
      'table-name',
      'casino',
      'coaster',
    ])
    expect(Object.keys(CHIP_PICTURES).map(Number).sort()).toEqual([...CHIP_VALUES].sort())
    for (const id of Object.keys(FELT_PICTURES)) expect(FELTS.map((f) => f.id)).toContain(id)
    for (const id of Object.keys(EDGE_PICTURES)) expect(EDGES.map((e) => e.id)).toContain(id)
    for (const id of Object.keys(BACK_PICTURES))
      expect([...BACKS.map((b) => b.id), 'casino', 'coaster']).toContain(id)
  })

  it('serves every picture from public/decor, one folder per kind', () => {
    const all = [
      ...Object.values(FELT_PICTURES).map((p) => p.file),
      ...Object.values(MEDALLIONS),
      ...Object.values(EDGE_PICTURES).flatMap((p) => [p.x, p.y, p.frame].filter(Boolean)),
      ...Object.values(BACK_PICTURES),
      ...Object.values(CHIP_PICTURES),
      ...Object.values(FOYER_PICTURES),
    ]
    for (const file of all)
      expect(file).toMatch(/^decor\/(felts|edges|backs|chips|foyer)\/[a-z0-9-]+\.(webp|svg)$/)
    expect(new Set(all).size).toBe(all.length)
  })

  it("loads the default Classic's felt, walnut and red lattice, nothing else", () => {
    expect(picturesOf(resolveDecor(null, noTable))).toEqual([
      'decor/felts/green.webp',
      'decor/edges/walnut-x.webp',
      'decor/edges/walnut-y.webp',
      'decor/backs/red-lattice.webp',
    ])
  })

  it("adds a bar mat's medallion, the brass frame, and the ambiance's own pictures", () => {
    const poker = picturesOf(resolveDecor({ ambiance: 'poker', felt: 'bar-blue', edge: 'brass' }, noTable))
    expect(poker).toEqual([
      'decor/felts/bar-blue-medallion.webp',
      'decor/edges/brass.webp',
      'decor/backs/casino.webp',
      ...ambiancePictures('poker'),
    ])
    expect(ambiancePictures('poker')).toEqual(Object.values(CHIP_PICTURES))
  })

  it('lays no felt nor edge in the Foyer, whose own pictures it loads', () => {
    const foyer = picturesOf(resolveDecor({ ambiance: 'foyer', felt: 'burgundy', edge: 'oak' }, table))
    expect(foyer).toEqual(['decor/backs/coaster.webp', ...Object.values(FOYER_PICTURES)])
  })

  it('loads nothing for a piece still drawn: a portrait felt, no edge, the Marianne back', () => {
    const shown = resolveDecor({ felt: 'glucksmann', edge: 'none', deck: 'presidentiel' }, noTable)
    expect(picturesOf(shown)).toEqual([])
  })
})

describe('the level of a pictured demi', () => {
  it('shows the full glass whole at the brim: the beer under its head, the head in place', () => {
    expect(beerCut(1)).toEqual({
      liquid: FOAM_END,
      foamShift: 0,
      foamScale: 1,
      foamThickness: 1,
      foam: true,
    })
  })

  it('cuts the full glass lower as the beer goes down, the head going down with it', () => {
    const half = beerCut(0.5)
    expect(half.liquid).toBeGreaterThan(FOAM_END)
    expect(half.foamShift).toBeCloseTo(half.liquid - FOAM_END, 5)
    // The glass narrows towards its foot: the head shrinks to fit it.
    expect(half.foamScale).toBeLessThan(1)
    expect(half.foamScale).toBeGreaterThan(0.7)
    expect(beerCut(0.25).liquid).toBeGreaterThan(half.liquid)
  })

  it('thins the head as the beer goes down: a last sip has a thin collar, not a full head', () => {
    expect(beerCut(0.5).foamThickness).toBeLessThan(1)
    expect(beerCut(0.2).foamThickness).toBeLessThan(beerCut(0.5).foamThickness)
    expect(beerCut(0.2).foamThickness).toBeGreaterThan(0.3)
  })

  it('leaves an empty glass at zero, without a head under the last sip', () => {
    expect(beerCut(0).liquid).toBe(BEER_END)
    expect(beerCut(0.1).foam).toBe(false)
    expect(beerCut(0.2).foam).toBe(true)
  })
})
