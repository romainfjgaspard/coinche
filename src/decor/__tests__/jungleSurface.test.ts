import { describe, expect, it } from 'vitest'
import { MADRAS } from '../ambiances/jungle/surface'
import { JUNGLE_CLOTH } from '../pictures'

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

describe("the Jungle's cloth", () => {
  it('is the pictured madras, the same both ways, under the shade of the leaves at its edges', () => {
    for (const o of ['landscape', 'portrait'] as const) {
      const all = layers(MADRAS.layers(o))
      expect(all.at(-1)).toContain(JUNGLE_CLOTH.file)
      expect(all[0]).toMatch(/^radial-gradient/)
      const sizes = layers(MADRAS.sizes!(o))
      expect(sizes).toHaveLength(all.length)
      expect(sizes.at(-1)).toBe(`${JUNGLE_CLOTH.tile}px ${JUNGLE_CLOTH.tile}px`)
    }
    expect(MADRAS.cloth).toBe(JUNGLE_CLOTH.cloth)
  })

  it('draws no grain of its own: the picture has its weave', () => {
    expect(MADRAS.layers('landscape')).not.toContain('feTurbulence')
    expect(MADRAS.layers('landscape')).not.toContain('repeating-linear-gradient')
  })
})
