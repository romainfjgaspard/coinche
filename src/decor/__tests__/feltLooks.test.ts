import { describe, expect, it } from 'vitest'
import { FELTS } from '../catalog'
import { FELT_LOOKS, WEAVE } from '../feltLooks'
import { FELT_PICTURES, MEDALLIONS } from '../pictures'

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
  it('gives every felt of the catalogue a cloth of its own', () => {
    const cloths = FELTS.map((f) => FELT_LOOKS[f.id].cloth)
    for (const cloth of cloths) expect(cloth).toMatch(/^#[0-9a-f]{6}$/)
    expect(new Set(cloths).size).toBe(cloths.length)
  })

  it('prints the bar mats, each in an ink of its own around its pictured medallion, over the fine weave', () => {
    const bars = FELTS.filter((f) => FELT_LOOKS[f.id].markings?.kind === 'bar')
    expect(bars.map((f) => f.id)).toEqual(['bar-green', 'bar-burgundy', 'bar-blue', 'bar-black'])
    const inks = bars.map((f) => {
      const m = FELT_LOOKS[f.id].markings
      return m?.kind === 'bar' ? m.ink : null
    })
    for (const ink of inks) expect(ink).toMatch(/^#[0-9a-f]{6}$/)
    for (const f of bars) expect(FELT_LOOKS[f.id].layers('portrait')).toBe(WEAVE)
    for (const id of ['bar-green', 'bar-burgundy', 'bar-blue', 'bar-black'] as const) {
      const m = FELT_LOOKS[id].markings
      expect(m?.kind === 'bar' ? m.medallion : null).toBe(MEDALLIONS[id])
    }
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
      // The second word on one line, on the phone too.
      expect(decodeURIComponent(layers)).toContain('>ANTIFASCISTI !</text>')
      // The fist and the words alone: no rule, which reads as a stray "|".
      expect(decodeURIComponent(layers)).not.toContain('<line')
      for (const list of [look.sizes!(o), look.repeat!, look.position!])
        expect(count(list)).toBe(count(layers))
    }
    // Across the phone, whose narrowest (360 px) still holds the line; on the PC, low
    // enough to clear the blocks beside the trick.
    expect(look.sizes!('portrait').endsWith('90% auto')).toBe(true)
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
      const look = FELT_LOOKS[id]
      expect(look.layers('portrait')).toBe(`url("/${FELT_PICTURES[id].file}")`)
      expect(look.cloth).toBe(FELT_PICTURES[id].cloth)
      expect(look.sizes!('landscape')).toBe('320px 320px')
      expect(look.markings).toBeUndefined()
    }
  })
})
