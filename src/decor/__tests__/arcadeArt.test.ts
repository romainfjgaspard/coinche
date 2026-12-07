import { describe, expect, it } from 'vitest'
import { COINS_AT_START } from '../arcade'
import {
  ARCADE_INK,
  COIN,
  HEART,
  MONSTER,
  arcadeBackSvg,
  arcadeTileSvg,
  coinPile,
  svgUri,
} from '../arcadeArt'
import { spriteSize } from '../pixels'

describe('the arcade sprites', () => {
  it("frames the monster's poses alike, so that one replaces the other in place", () => {
    const sizes = Object.values(MONSTER).map(spriteSize)
    for (const size of sizes) expect(size).toEqual(sizes[0])
    for (const frame of Object.values(MONSTER)) expect(new Set(frame.map((row) => row.length)).size).toBe(1)
  })

  it('paints every sprite in colours of the palette', () => {
    for (const sprite of [...Object.values(MONSTER), COIN, HEART])
      for (const c of new Set(sprite.join('').replaceAll('.', ''))) expect(ARCADE_INK).toHaveProperty(c)
  })
})

describe('coinPile', () => {
  it('keeps the same box from a full pile to the last coin, so that it never moves', () => {
    const full = coinPile(COINS_AT_START)
    expect(coinPile(1)).toMatchObject({ w: full.w, h: full.h })
    expect(full.w).toBe(spriteSize(COIN).w)
  })

  it('stacks the coins from the bottom of the box, the full pile reaching its top', () => {
    const { h, tops } = coinPile(COINS_AT_START)
    expect(tops).toHaveLength(COINS_AT_START)
    expect(tops[0]).toBe(h - spriteSize(COIN).h)
    expect(tops.at(-1)).toBe(0)
  })

  it("shows each lower coin's edge under the one above", () => {
    const { tops } = coinPile(4)
    for (let i = 1; i < tops.length; i++) expect(tops[i - 1] - tops[i]).toBeGreaterThanOrEqual(2)
  })

  it('never holds more than the coins of a game', () => {
    expect(coinPile(40).tops).toHaveLength(COINS_AT_START)
  })
})

describe('arcadeBackSvg', () => {
  it('draws a whole card, 100 × 144, the same every time', () => {
    const svg = arcadeBackSvg()
    expect(svg).toMatch(/^<svg /)
    expect(svg).toContain('viewBox="0 0 100 144"')
    expect(svg).toBe(arcadeBackSvg())
  })
})

describe('arcadeTileSvg', () => {
  it('draws the thumbnail at the 5:3 of the other ambiances', () => {
    expect(arcadeTileSvg()).toContain('viewBox="0 0 200 120"')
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
