import { describe, expect, it } from 'vitest'
import {
  ARCADE_INK,
  BACK_SIZE,
  COIN_TURN,
  HEART,
  MONSTER,
  MONSTER_BASE,
  SLOT,
  TILE_SIZE,
  arcadeBackSvg,
  arcadeTileSvg,
  monsterInk,
  neonFrame,
  planetSprite,
  scoreLine,
  scoreScreenSize,
  slotLayout,
  svgUri,
} from '../arcadeArt'
import { spriteSize } from '../pixels'

const inksOf = (sprite: readonly string[]) => new Set(sprite.join('').replaceAll('.', ''))

describe('the monster', () => {
  it('frames its poses alike at each size, so that one replaces the other in place', () => {
    for (const size of Object.values(MONSTER)) {
      const sizes = Object.values(size).map(spriteSize)
      for (const s of sizes) expect(s).toEqual(sizes[0])
    }
  })

  it('has twice the pixels at its large size, never pixels twice as big', () => {
    const base = spriteSize(MONSTER_BASE.idle)
    expect(spriteSize(MONSTER.large.idle)).toEqual({ w: 2 * base.w + 2, h: 2 * base.h + 2 })
    expect(spriteSize(MONSTER.small.idle)).toEqual({ w: base.w + 2, h: base.h + 2 })
  })

  it('wears the colour of its side: gold for us, blue for them, one each at the enculette', () => {
    expect(monsterInk('us', 0).b).toBe('#d9a441')
    expect(monsterInk('them', 1).b).toBe('#7fa8c9')
    const players = [0, 1, 2].map((i) => monsterInk('player', i).b)
    expect(new Set(players).size).toBe(3)
  })

  it('is painted in colours it knows', () => {
    const ink = monsterInk('us', 0)
    for (const sprite of [...Object.values(MONSTER.large), ...Object.values(MONSTER.small), HEART])
      for (const c of inksOf(sprite)) expect(ink).toHaveProperty(c)
  })
})

describe('the coin slot', () => {
  it('turns its coin in frames of the same size', () => {
    for (const frame of COIN_TURN) expect(spriteSize(frame)).toEqual(spriteSize(COIN_TURN[0]))
  })

  it('is painted in colours of the palette', () => {
    for (const sprite of [SLOT, ...COIN_TURN])
      for (const c of inksOf(sprite)) expect(ARCADE_INK).toHaveProperty(c)
  })

  it('lays the plate, the coin beside it and the credits under them, inside its box', () => {
    const l = slotLayout('×07')
    const slot = spriteSize(SLOT)
    expect(l.coin.x).toBe(l.slot.x + slot.w + 1)
    expect(l.text.y).toBeGreaterThan(Math.max(l.slot.y + slot.h, l.coin.y) - 1)
    expect(l.text.y + 5).toBe(l.h)
    expect(l.coin.x + spriteSize(COIN_TURN[0]).w).toBeLessThanOrEqual(l.w)
  })

  it('fits the narrowest place of a phone (17 × 21 pixels)', () => {
    const l = slotLayout('×10')
    expect(l.w).toBeLessThanOrEqual(17)
    expect(l.h).toBeLessThanOrEqual(21)
  })
})

describe('planetSprite', () => {
  it('draws a round planet, as wide as high without rings', () => {
    expect(spriteSize(planetSprite(5))).toEqual({ w: 11, h: 11 })
  })

  it('draws its rings wider than it', () => {
    const ringed = spriteSize(planetSprite(5, true))
    expect(ringed.w).toBeGreaterThan(11)
    expect(ringed.h).toBeGreaterThanOrEqual(11)
  })

  it('is the same on every screen', () => {
    expect(planetSprite(6, true)).toEqual(planetSprite(6, true))
  })
})

describe('neonFrame', () => {
  const line = { x: 10, y: 10, w: 80, h: 40, r: 6 }

  it('draws a pink tube and a cyan one, each one pixel wide in its darker glow', () => {
    const inks = new Set(neonFrame(line).map((r) => r.c))
    expect(inks).toContain(ARCADE_INK.p)
    expect(inks).toContain(ARCADE_INK.c)
    expect(inks).toContain(ARCADE_INK.P)
    expect(inks).toContain(ARCADE_INK.C)
  })

  it('draws whole pixels only', () => {
    for (const r of neonFrame(line))
      for (const v of [r.x, r.y, r.w, r.h]) expect(Number.isInteger(v)).toBe(true)
  })

  it('lays a band of rim first, when there is one', () => {
    const rim = {
      outer: { x: 0, y: 0, w: 100, h: 60, r: 12 },
      inner: { x: 4, y: 4, w: 92, h: 52, r: 8 },
      ink: '#0b0c1a',
    }
    expect(neonFrame(line, rim)[0].c).toBe('#0b0c1a')
  })
})

describe('the score screen', () => {
  it('writes a line in the pixel font in its glow, twice the pixels when large', () => {
    const small = spriteSize(scoreLine('NOUS 0340', 'us', false).sprite)
    const large = spriteSize(scoreLine('NOUS 0340', 'us', true).sprite)
    expect(small.h).toBe(5 + 2)
    expect(large.h).toBe(10 + 2)
    expect(large.w).toBe(2 * (small.w - 2) + 2)
  })

  it('keeps one box whatever it shows: its widest line, three lines whose glows share a row', () => {
    expect(scoreScreenSize(false).h).toBe(3 * 7 - 2)
    for (const large of [false, true]) {
      const box = scoreScreenSize(large)
      for (const text of ['NOUS 0340', 'HIGH SCORE', '×4 COMBO', 'INSERT COIN'])
        expect(spriteSize(scoreLine(text, 'us', large).sprite).w).toBeLessThanOrEqual(box.w)
    }
  })
})

describe('arcadeBackSvg', () => {
  it('draws a whole card on the grid of the cards, the same every time', () => {
    const svg = arcadeBackSvg()
    expect(svg).toMatch(/^<svg /)
    expect(svg).toContain(`viewBox="0 0 ${BACK_SIZE.w} ${BACK_SIZE.h}"`)
    expect(svg).toContain('crispEdges')
    expect(svg).toBe(arcadeBackSvg())
  })

  it('has no blur: its glow is pixels', () => {
    expect(arcadeBackSvg()).not.toContain('feGaussianBlur')
  })
})

describe('arcadeTileSvg', () => {
  it('draws the thumbnail at the 5:3 of the other ambiances, on whole pixels', () => {
    expect(TILE_SIZE.w / TILE_SIZE.h).toBeCloseTo(5 / 3)
    expect(arcadeTileSvg()).toContain(`viewBox="0 0 ${TILE_SIZE.w} ${TILE_SIZE.h}"`)
    expect(arcadeTileSvg()).not.toContain('feGaussianBlur')
  })

  it('lays no card on the table, like the thumbnails of the other ambiances', () => {
    expect(arcadeTileSvg()).not.toContain('#fbf8f0')
  })
})

describe('svgUri', () => {
  it('makes an SVG an address an image can show', () => {
    expect(svgUri('<svg a="#1"/>')).toBe(`data:image/svg+xml,${encodeURIComponent('<svg a="#1"/>')}`)
  })
})
