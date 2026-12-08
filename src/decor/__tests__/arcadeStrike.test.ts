import { describe, expect, it } from 'vitest'
import { bannerCenter, bannerSprite, bannerSteps, bannerTexts, onGrid, sparksOf } from '../arcadeStrike'
import { GLYPH_HEIGHT, pixelText, spriteSize } from '../pixels'
import { durationOf, impactsOf } from '../strike'

describe("the Arcade's banner", () => {
  it('says the call, then its combo', () => {
    expect(bannerTexts('coinche')).toEqual({ label: 'COINCHE !', combo: '×2 COMBO' })
    expect(bannerTexts('surcoinche')).toEqual({ label: 'SURCOINCHE !', combo: '×4 COMBO' })
  })

  it('writes in the pixel font refined by Scale2x, never grown: twice its pixels, outlined', () => {
    const text = pixelText('COINCHE !', 'r')
    const banner = bannerSprite('COINCHE !', 'r')
    expect(spriteSize(banner)).toEqual({ w: 2 * spriteSize(text).w + 2, h: 2 * GLYPH_HEIGHT + 2 })
    // Scale2x rounds the steps: a grown letter would be all squares of four.
    const rows = banner.slice(1, -1).map((r) => r.slice(1, -1))
    const blocks = rows.every((r, y) => y % 2 === 1 || r === rows[y + 1])
    expect(blocks).toBe(false)
    expect(banner.join('')).toContain('k')
    expect(banner.join('').replaceAll(/[.rk]/g, '')).toBe('')
  })

  it('blinks the call from each impact, then holds it, then lights the combo until the end', () => {
    for (const kind of ['coinche', 'surcoinche'] as const) {
      const steps = bannerSteps(kind, false)
      const [first] = impactsOf(kind)
      expect(steps[0]).toEqual({ at: first, text: 'label' })
      expect(steps.at(-1)).toEqual({ at: durationOf(kind), text: null })
      const combo = steps.findIndex((s) => s.text === 'combo')
      // Off between two lit moments of the call, before the combo.
      expect(steps.slice(0, combo).some((s) => s.text === null)).toBe(true)
      expect(steps[combo].at).toBeGreaterThan(impactsOf(kind).at(-1)!)
      expect(steps[combo - 1].text).toBe('label')
      // In time order, each step changing what is shown.
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i].at).toBeGreaterThan(steps[i - 1].at)
        expect(steps[i].text).not.toBe(steps[i - 1].text)
      }
    }
    // The surcoinche blinks again at its second blow.
    const offs = (kind: 'coinche' | 'surcoinche') =>
      bannerSteps(kind, false).filter((s) => s.text === null).length
    expect(offs('surcoinche')).toBeGreaterThan(offs('coinche'))
  })

  it('never blinks without motion: the call, then the combo, held', () => {
    const steps = bannerSteps('surcoinche', true)
    expect(steps.map((s) => s.text)).toEqual(['label', 'combo', null])
  })
})

describe("the banner's place", () => {
  it('stands in the middle of the table, where the bids leave it room, on the grid', () => {
    // On a large screen, below the bidding panel, in the upper middle; on a phone, above it.
    const pc = bannerCenter({ w: 1533, h: 635 }, { w: 300, h: 36 }, 'pc', 3)
    expect(pc.x).toBeCloseTo(1533 / 2, -1)
    expect(pc.y).toBeGreaterThan(635 * 0.6)
    const phone = bannerCenter({ w: 390, h: 788 }, { w: 200, h: 24 }, 'phone', 2)
    expect(phone.y).toBeLessThan(788 * 0.55)
    for (const [p, k] of [
      [pc, 3],
      [phone, 2],
    ] as const) {
      expect(p.x % k).toBe(0)
      expect(p.y % k).toBe(0)
    }
  })

  it('keeps the whole banner on the table', () => {
    const p = bannerCenter({ w: 300, h: 200 }, { w: 280, h: 30 }, 'phone', 2)
    expect(p.x - 140).toBeGreaterThanOrEqual(0)
    expect(p.x + 140).toBeLessThanOrEqual(300)
  })
})

describe("the Arcade's sparks", () => {
  it('flies eight sparks from each impact, one each way, on the grid', () => {
    for (const kind of ['coinche', 'surcoinche'] as const) {
      const sparks = sparksOf(kind)
      expect(sparks).toHaveLength(8 * impactsOf(kind).length)
      for (const ms of impactsOf(kind)) {
        const these = sparks.filter((s) => s.delay === ms)
        expect(new Set(these.map((s) => `${s.dx},${s.dy}`)).size).toBe(8)
        for (const s of these) {
          expect([-1, 0, 1]).toContain(s.dx)
          expect([-1, 0, 1]).toContain(s.dy)
          expect(Number.isInteger(s.reach)).toBe(true)
          // Flown in four steps of whole pixels.
          expect(s.reach % 4).toBe(0)
          expect(s.reach).toBeGreaterThan(0)
        }
      }
    }
  })

  it('lights them in the neons and the coin gold', () => {
    const inks = new Set(sparksOf('coinche').map((s) => s.ink))
    expect([...inks].sort()).toEqual(['c', 'p', 'y'])
  })
})

describe('onGrid', () => {
  it('rounds a length to whole pixels of the grid', () => {
    expect(onGrid(100, 3)).toBe(99)
    expect(onGrid(101, 3)).toBe(102)
    expect(onGrid(-7, 3)).toBe(-6)
  })
})
