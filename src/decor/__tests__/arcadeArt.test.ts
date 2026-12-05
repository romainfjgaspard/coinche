import { describe, expect, it } from 'vitest'
import { ARCADE_INK, COIN, HEART, MONSTER, arcadeBackSvg, arcadeTileSvg, svgUri } from '../arcadeArt'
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
})

describe('svgUri', () => {
  it('makes an SVG an address an image can show', () => {
    expect(svgUri('<svg a="#1"/>')).toBe(`data:image/svg+xml,${encodeURIComponent('<svg a="#1"/>')}`)
  })
})
