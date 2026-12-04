import { describe, expect, it } from 'vitest'
import { WOOD } from '../ambiances/foyer/surface'
import { FOYER_WOOD } from '../pictures'

/** The layers of a CSS background list: its commas outside any parentheses, plus one. */
function layers(css: string): string[] {
  const out = ['']
  let depth = 0
  for (const c of css) {
    if (c === '(') depth++
    else if (c === ')') depth--
    if (c === ',' && depth === 0) out.push('')
    else out[out.length - 1] += c
  }
  return out
}

describe("the foyer's table", () => {
  it('is the pictured wood, its planks along the table: across on the PC, upright on the phone', () => {
    const pc = layers(WOOD.layers('landscape'))
    const phone = layers(WOOD.layers('portrait'))
    expect(pc.at(-1)).toContain(FOYER_WOOD.landscape)
    expect(phone.at(-1)).toContain(FOYER_WOOD.portrait)
    expect(WOOD.cloth).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('keeps the lamp over the wood, and draws no ring nor plank of its own', () => {
    const css = WOOD.layers('landscape')
    expect(css).toMatch(/^radial-gradient/)
    expect(css).not.toContain('circle')
    expect(css).not.toContain('repeating-linear-gradient')
    expect(css).not.toContain('feTurbulence')
  })

  it('sizes each layer: the light over the table, the wood a tile repeated', () => {
    for (const o of ['landscape', 'portrait'] as const) {
      const sizes = layers(WOOD.sizes!(o))
      expect(sizes).toHaveLength(layers(WOOD.layers(o)).length)
      expect(sizes.at(-1)).toMatch(/^\d+px \d+px$/)
    }
  })
})
