import { describe, expect, it } from 'vitest'
import { FELTS } from '../catalog'
import { FELT_LOOKS, WEAVE, feltLook, grain } from '../feltLooks'
import { FELT_PICTURES } from '../pictures'

/** The layers of a CSS background list: its commas outside any parentheses, plus one. */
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

  it('prints the bar mats, each in an ink of its own, over the fine weave', () => {
    const bars = FELTS.filter((f) => FELT_LOOKS[f.id].markings?.kind === 'bar')
    expect(bars.map((f) => f.id)).toEqual(['bar-green', 'bar-burgundy', 'bar-blue', 'bar-black'])
    const inks = bars.map((f) => {
      const m = FELT_LOOKS[f.id].markings
      return m?.kind === 'bar' ? m.ink : null
    })
    for (const ink of inks) expect(ink).toMatch(/^#[0-9a-f]{6}$/)
    for (const f of bars) expect(FELT_LOOKS[f.id].layers('portrait')).toBe(WEAVE)
  })

  it('makes a grain a stitched tile, so that it repeats without a seam', () => {
    const svg = decodeURIComponent(
      grain({ size: 64, frequency: 0.5, octaves: 2, rgb: [0, 0, 0], gain: 1, offset: 0 }),
    )
    expect(svg).toContain("width='64' height='64'")
    expect(svg).toContain("stitchTiles='stitch'")
  })

  it('papers the two portrait felts with their own picture, loaded only when they are shown', () => {
    for (const [id, file] of [
      ['glucksmann', 'portraits/glucksmann-tile.webp'],
      ['melenchon', 'portraits/melenchon-tile.webp'],
    ] as const) {
      const layers = FELT_LOOKS[id].layers('portrait')
      expect(layers).toContain(`url("/${file}")`)
      // One size for each layer: a size list shorter than the layers would repeat itself.
      expect(count(FELT_LOOKS[id].sizes!('portrait'))).toBe(count(layers))
    }
  })

  it('draws the slogan felt itself, once and centred, under the weave of every felt', () => {
    const look = FELT_LOOKS.antifascisti
    for (const o of ['portrait', 'landscape'] as const) {
      const layers = look.layers(o)
      expect(layers.startsWith(WEAVE)).toBe(true)
      expect(layers).toContain('data:image/svg+xml')
      expect(layers).not.toContain('.webp')
      expect(decodeURIComponent(layers)).toContain('Siamo tutti')
      for (const list of [look.sizes!(o), look.repeat!, look.position!])
        expect(count(list)).toBe(count(layers))
    }
    // Across the phone; on the PC, low enough to clear the blocks beside the trick.
    expect(look.sizes!('portrait').endsWith('80% auto')).toBe(true)
    expect(look.sizes!('landscape').endsWith('auto 56%')).toBe(true)
    expect(look.repeat!.endsWith('no-repeat')).toBe(true)
  })

  it('lays the poster once, as a sheet in the middle of a dark cloth', () => {
    const look = FELT_LOOKS['antifa-poster']
    const layers = look.layers('landscape')
    expect(layers).toContain('url("/portraits/antifa-poster-felt.webp")')
    for (const list of [look.sizes!('landscape'), look.repeat!, look.position!])
      expect(count(list)).toBe(count(layers))
    expect(look.repeat).toBe('repeat,no-repeat,repeat,repeat')
    expect(look.position).toContain('center')
  })

  it('shows a plain felt by its picture, a tile repeated over its mean colour', () => {
    for (const id of ['green', 'burgundy', 'midnight', 'black-gold'] as const) {
      const look = feltLook(id)
      expect(look.layers('portrait')).toBe(`url("/${FELT_PICTURES[id]!.file}")`)
      expect(look.cloth).toBe(FELT_PICTURES[id]!.cloth)
      expect(look.sizes!('landscape')).toBe('320px 320px')
    }
  })

  it('keeps the drawing of a felt without a picture', () => {
    for (const id of ['bar-green', 'glucksmann', 'antifascisti'] as const)
      expect(feltLook(id)).toBe(FELT_LOOKS[id])
  })
})
