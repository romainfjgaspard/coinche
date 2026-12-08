/// <reference types="node" />
/**
 * The theme of each ambiance (docs/DECOR.md): its values, and the contrast of the colours
 * that carry a meaning on its panels (WCAG: 4.5:1 for running text, 3:1 for large figures
 * and lines). A theme that falls below fails here, before anyone reads it at the table.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../contrast'
import { MEANING_COLORS, PLAYER_COLORS } from '../meaningColors'
import { AMBIANCE_THEMES, CLASSIC_THEME, PIXEL_UI_VARS, THEME_VARS, hasPixelUi, themeCss } from '../themes'

const STYLE = readFileSync(new URL('../../style.css', import.meta.url), 'utf8')

describe('contrastRatio', () => {
  it('follows WCAG: 21 for black on white, 1 for a colour on itself, symmetric', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#7fa8c9', '#7fa8c9')).toBe(1)
    expect(contrastRatio('#d9a441', '#0a2a1f')).toBeCloseTo(contrastRatio('#0a2a1f', '#d9a441'), 10)
    expect(contrastRatio('#d9a441', '#0a2a1f')).toBeCloseTo(6.85, 2)
  })
})

describe('the Classic theme', () => {
  it("is today's, written once in style.css", () => {
    for (const name of THEME_VARS) {
      const declared = STYLE.match(new RegExp(`--ambiance-${name}: ([^;]+);`))?.[1]
      expect(declared, name).toBe(CLASSIC_THEME[name])
    }
  })

  it('keeps the colours that carry a meaning in @theme, out of the ambiances', () => {
    for (const [name, value] of Object.entries(MEANING_COLORS)) {
      expect(STYLE).toContain(`--color-${name}: ${value};`)
    }
  })
})

describe('the theme of each ambiance', () => {
  it('gives every variable, and only them; the Arcade, those of its pixel game screen too', () => {
    for (const [id, theme] of Object.entries(AMBIANCE_THEMES)) {
      const vars = id === 'neon' ? [...THEME_VARS, ...PIXEL_UI_VARS] : [...THEME_VARS]
      expect(Object.keys(theme).sort(), id).toEqual(vars.sort())
    }
  })

  it("writes the Arcade's game screen in its pixel font, at 8 pixels of its grid, its corners in a step", () => {
    const neon = AMBIANCE_THEMES.neon!
    expect(neon['ui-font']).toBe(neon['font-display'])
    // Divided by the zoom of its block (`zoomed`), to stay on the grid once zoomed; on the
    // pixel of its block when it has one of its own (`--ui-pixel`: the bidding panel and its
    // history on a PC), else on the table's.
    const dot = 'var(--ui-pixel, var(--ambiance-pixel))'
    expect(neon['ui-text']).toBe(`calc(8 * ${dot} / var(--ui-zoom, 1))`)
    expect(neon['ui-line']).toBe(`calc(10 * ${dot} / var(--ui-zoom, 1))`)
    expect(neon['ui-radius']).toBe(`calc(${dot} / var(--ui-zoom, 1))`)
    expect(neon['ui-corner']).toBe('notch')
    // A button keeps its height, and grows when its text wraps to two lines.
    expect(neon['ui-fit']).toBe('max-content')
    // A table's columns kept apart by four pixels: its figures would run together.
    expect(neon['ui-cell-gap']).toBe(`calc(4 * ${dot} / var(--ui-zoom, 1))`)
    const css = themeCss('neon', neon)
    // Declared again in every zoomed block, or one with its own pixel: a variable takes the
    // zoom, and the pixel, where it is declared.
    expect(css).toContain(
      ":root[data-ambiance='neon'],:root[data-ambiance='neon'] :is([style*='--ui-zoom'],[style*='--ui-pixel']){--ambiance-ui-font:",
    )
    expect(css).toContain(`--ambiance-ui-text:calc(8 * ${dot} / var(--ui-zoom, 1));`)
    // Elsewhere, none: the game screen keeps its own fonts and corners.
    for (const id of ['poker', 'foyer', 'jungle'] as const)
      expect(themeCss(id, AMBIANCE_THEMES[id]!)).not.toContain('--ambiance-ui-')
    expect(STYLE).not.toMatch(/--ambiance-ui-[a-z]+:/)
  })

  it('lets the game screen take those variables, falling back on its own styles without them', () => {
    for (const name of PIXEL_UI_VARS) expect(STYLE).toContain(`var(--ambiance-${name}, revert-layer)`)
    expect(STYLE).toContain('[data-pixel-ui]')
  })

  it('is written under its own root, which outweighs Classic wherever it is loaded', () => {
    const css = themeCss('poker', AMBIANCE_THEMES.poker!)
    expect(css.startsWith(":root[data-ambiance='poker']{")).toBe(true)
    expect(css).toContain(`--ambiance-felt:${AMBIANCE_THEMES.poker!.felt};`)
    expect(css).toContain(`--ambiance-font-display:${AMBIANCE_THEMES.poker!['font-display']};`)
  })

  it('gives the Jungle deep foliage panels and the sun and the madras for its accents', () => {
    const jungle = AMBIANCE_THEMES.jungle!
    expect(jungle.felt).toBe('#16392a')
    expect(jungle.sage).toBe('#e7bf5c')
    expect(jungle.dusk).toBe('#c9894a')
    expect(jungle['font-width']).toBe('1')
  })

  it("says how wide its title font is against the app's: 1, wider at the Arcade", () => {
    expect(CLASSIC_THEME['font-width']).toBe('1')
    expect(AMBIANCE_THEMES.foyer!['font-width']).toBe('1')
    expect(Number(AMBIANCE_THEMES.neon!['font-width'])).toBeGreaterThan(1)
  })

  it('loads a font of its own with its theme only: the pixel font of the Arcade', () => {
    const neon = themeCss('neon', AMBIANCE_THEMES.neon!)
    expect(neon).toMatch(/^@font-face\{font-family:'[^']+';src:url\("[^"]+fonts\/[a-z0-9-]+\.ttf"\)/)
    expect(neon).toContain('font-display:swap')
    const family = /font-family:'([^']+)'/.exec(neon)![1]
    expect(AMBIANCE_THEMES.neon!['font-display']).toContain(`'${family}'`)
    expect(themeCss('poker', AMBIANCE_THEMES.poker!)).not.toContain('@font-face')
  })

  const themes = { classic: CLASSIC_THEME, ...AMBIANCE_THEMES }
  for (const [id, theme] of Object.entries(themes)) {
    describe(id, () => {
      const panels = { felt: theme.felt, 'felt-dark': theme['felt-dark'], table: theme.table }

      it('reads running text on its panels at 4.5:1: its own text colours, Nous and Eux', () => {
        const text = {
          ivory: theme.ivory,
          mist: theme.mist,
          sage: theme.sage,
          gold: MEANING_COLORS.gold,
          them: MEANING_COLORS.them,
        }
        for (const [bg, bgValue] of Object.entries(panels))
          for (const [fg, fgValue] of Object.entries(text))
            expect(contrastRatio(fgValue, bgValue), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      })

      it('reads large figures and lines at 3:1: made, down, the players, the faint text', () => {
        const large = {
          good: MEANING_COLORS.good,
          bad: MEANING_COLORS.bad,
          dusk: theme.dusk,
          ...Object.fromEntries(PLAYER_COLORS.map((c, i) => [`player ${i + 1}`, c])),
        }
        for (const [bg, bgValue] of Object.entries(panels))
          for (const [fg, fgValue] of Object.entries(large))
            expect(contrastRatio(fgValue, bgValue), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3)
      })

      it('reads its text on the red badges, and on the gold buttons', () => {
        expect(contrastRatio(theme.ivory, MEANING_COLORS['red-card'])).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(theme.felt, MEANING_COLORS.gold)).toBeGreaterThanOrEqual(4.5)
      })
    })
  }
})

describe('hasPixelUi', () => {
  it('tells the Arcade, the one ambiance that imposes its look on the game screen', () => {
    expect(hasPixelUi('neon')).toBe(true)
    for (const id of ['classic', 'jungle', 'poker'] as const) expect(hasPixelUi(id)).toBe(false)
  })
})
