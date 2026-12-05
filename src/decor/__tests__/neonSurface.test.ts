import { describe, expect, it } from 'vitest'
import { GLASS, NEON_TABLE } from '../ambiances/neon/surface'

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

describe("the Arcade's glass", () => {
  it('is drawn on a night-black cloth, with no picture to load', () => {
    expect(GLASS.cloth).toMatch(/^#[0-9a-f]{6}$/)
    for (const o of ['landscape', 'portrait'] as const) expect(GLASS.layers(o)).not.toContain('url(')
  })

  it('sizes each of its layers', () => {
    for (const o of ['landscape', 'portrait'] as const)
      expect(layers(GLASS.sizes!(o))).toHaveLength(layers(GLASS.layers(o)).length)
  })

  it('keeps the screen under the glass dim: no layer brighter than a faint glow', () => {
    const alphas = [...GLASS.layers('landscape').matchAll(/rgba\([^)]*,\s*([\d.]+)\)/g)].map((m) =>
      Number(m[1]),
    )
    expect(alphas.length).toBeGreaterThan(0)
    for (const a of alphas) expect(a).toBeLessThanOrEqual(0.6)
  })
})

describe("the Arcade's table", () => {
  it("keeps today's rounded table, its neon line where the stitching runs", () => {
    expect(NEON_TABLE).toMatchObject({ corner: 44, blockInset: 0, line: 12 })
  })

  it('makes its line glow pink with a cyan line around it, on the PC and on the phone', () => {
    expect(NEON_TABLE.lineStyle?.boxShadow).toBeTruthy()
    expect(NEON_TABLE.lineStyle?.outline).toContain('#36e6ff')
    expect(NEON_TABLE.phoneRadius).not.toContain('%')
  })
})
