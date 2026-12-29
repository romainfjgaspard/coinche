import { describe, expect, it } from 'vitest'
import { BACKS, EDGES, FELTS, resolveDecor } from '../catalog'
import { CHIP_VALUES } from '../poker'
import {
  AMBIANCE_TILES,
  BACK_PICTURES,
  BEER_END,
  BRASS_FRAME,
  CHIP_PICTURES,
  FELT_PICTURES,
  FOAM_END,
  FOYER_PICTURES,
  FOYER_WOOD,
  JUNGLE_BAMBOO,
  JUNGLE_CLOTH,
  JUNGLE_PICTURES,
  MEDALLIONS,
  RAIL_PICTURES,
  STRIKE_FIST,
  STRIKE_FIST_PIXEL,
  ambiancePictures,
  beerCut,
  picturesOf,
} from '../pictures'

describe('decor pictures', () => {
  it('gives a picture to the pieces retouched with ChatGPT and kept, and only to them', () => {
    expect(Object.keys(FELT_PICTURES)).toEqual(['green', 'burgundy', 'midnight', 'black-gold'])
    expect(Object.keys(MEDALLIONS)).toEqual(['bar-green', 'bar-burgundy', 'bar-blue', 'bar-black'])
    expect(Object.keys(RAIL_PICTURES)).toEqual(['walnut', 'oak', 'black-leather', 'burgundy-leather'])
    // The two lattices keep their drawing, which reads from afar on an opponent's small back.
    expect(Object.keys(BACK_PICTURES)).toEqual([
      'art-deco',
      'table-name',
      'casino',
      'coaster',
      'canopee',
      'foliage',
    ])
    expect(Object.keys(CHIP_PICTURES).map(Number).sort()).toEqual([...CHIP_VALUES].sort())
    for (const id of Object.keys(FELT_PICTURES)) expect(FELTS.map((f) => f.id)).toContain(id)
    for (const id of Object.keys(RAIL_PICTURES)) expect(EDGES.map((e) => e.id)).toContain(id)
    for (const id of Object.keys(BACK_PICTURES))
      expect([...BACKS.map((b) => b.id), 'casino', 'coaster', 'foliage']).toContain(id)
  })

  it('serves every picture from public/decor, one folder per kind', () => {
    const all = [
      ...Object.values(FELT_PICTURES).map((p) => p.file),
      ...Object.values(MEDALLIONS),
      ...Object.values(RAIL_PICTURES).flatMap((p) => [p.x, p.y]),
      BRASS_FRAME,
      ...Object.values(BACK_PICTURES),
      ...Object.values(CHIP_PICTURES),
      ...Object.values(FOYER_PICTURES),
      FOYER_WOOD.landscape,
      FOYER_WOOD.portrait,
      ...Object.values(AMBIANCE_TILES),
      STRIKE_FIST,
      STRIKE_FIST_PIXEL,
      ...Object.values(JUNGLE_PICTURES),
      JUNGLE_CLOTH.file,
      JUNGLE_BAMBOO.x,
      JUNGLE_BAMBOO.y,
    ]
    for (const file of all)
      expect(file).toMatch(
        /^decor\/(felts|edges|backs|chips|foyer|jungle|tiles|strike)\/[a-z0-9-]+\.(webp|svg|png)$/,
      )
    expect(new Set(all).size).toBe(all.length)
  })

  it("loads the default Classic's felt and walnut, nothing else: its red lattice is drawn", () => {
    expect(picturesOf(resolveDecor(null))).toEqual([
      'decor/felts/green.webp',
      'decor/edges/walnut-x.webp',
      'decor/edges/walnut-y.webp',
    ])
  })

  it("adds a bar mat's medallion, the brass frame, and the ambiance's own pictures", () => {
    const poker = picturesOf(resolveDecor({ ambiance: 'poker', felt: 'bar-blue', edge: 'brass' }))
    expect(poker).toEqual([
      'decor/felts/bar-blue-medallion.webp',
      'decor/edges/brass.webp',
      'decor/backs/casino.webp',
      ...ambiancePictures('poker'),
    ])
    expect(ambiancePictures('poker')).toEqual(Object.values(CHIP_PICTURES))
  })

  it('lays no felt nor edge in the Foyer, whose own pictures it loads, its wood both ways', () => {
    const foyer = picturesOf(resolveDecor({ ambiance: 'foyer', felt: 'burgundy', edge: 'oak' }))
    expect(foyer).toEqual(['decor/backs/coaster.webp', ...ambiancePictures('foyer')])
    expect(ambiancePictures('foyer')).toEqual([
      ...Object.values(FOYER_PICTURES),
      'decor/foyer/wood-x.webp',
      'decor/foyer/wood-y.webp',
    ])
  })

  it('lays no felt nor chosen edge in the Jungle: its foliage back, then its cloth, its bamboo and its objects', () => {
    const jungle = picturesOf(resolveDecor({ ambiance: 'jungle', felt: 'burgundy', edge: 'oak' }))
    expect(jungle).toEqual(['decor/backs/foliage.webp', ...ambiancePictures('jungle')])
    expect(ambiancePictures('jungle')).toEqual([
      ...Object.values(JUNGLE_PICTURES),
      'decor/jungle/madras.webp',
      'decor/jungle/bamboo-x.webp',
      'decor/jungle/bamboo-y.webp',
      'decor/jungle/knot.webp',
    ])
  })

  it("loads the Canopée deck's back with the deck: the matching back is its own", () => {
    expect(picturesOf(resolveDecor({ deck: 'canopee' }))).toEqual([
      'decor/felts/green.webp',
      'decor/edges/walnut-x.webp',
      'decor/edges/walnut-y.webp',
      'decor/backs/canopee.webp',
    ])
  })

  it('gives each ambiance offered in the panel its thumbnail, and the coinche its fist', () => {
    expect(Object.keys(AMBIANCE_TILES)).toEqual(['classic', 'poker', 'foyer', 'jungle'])
    expect(AMBIANCE_TILES.foyer).toBe('decor/tiles/foyer.webp')
    expect(STRIKE_FIST).toBe('decor/strike/fist.webp')
  })

  it("loads the Arcade's pixel fist with its kit, a lossless picture to keep its pixels", () => {
    expect(STRIKE_FIST_PIXEL).toBe('decor/strike/fist-pixel.png')
    expect(ambiancePictures('neon')).toEqual([STRIKE_FIST_PIXEL])
  })

  it('loads nothing for a piece still drawn: the slogan felt, no edge, the Marianne back', () => {
    const shown = resolveDecor({ felt: 'antifascisti', edge: 'none', deck: 'presidentiel' })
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
