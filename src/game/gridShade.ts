/**
 * The tint of the cells of a distribution grid (`DistributionGrid.vue`): how strong each
 * cell is, in which hue, and which ink stays readable on it.
 *
 * - On the table scale, a cell is measured against the largest cell of the grid: it
 *   compares rows with one another.
 * - Per column, the tints of each column stretch from its smallest non-empty cell (the
 *   faintest tint) to its largest (the strongest): a column that only goes from 10 to 30 %
 *   still shows who is above the others in it.
 *
 * Gold reads all the contracts, green the made ones (or the won coinches), red the
 * failed ones. Every percentage is written in the same light ink: each hue stops at the
 * strongest tint on which that ink still reads at 4.5:1. Pure: no Vue, so that it is
 * tested on its own.
 */

export type ShadeScale = 'table' | 'column'
export type ShadeHue = 'gold' | 'green' | 'red'

export const SHADE_HUES: Readonly<Record<ShadeHue, string>> = {
  gold: '#d9a441',
  green: '#52a884',
  red: '#cc6b4a',
}
/** The surface under the grid, through which the translucent tints are seen. */
export const GRID_SURFACE = '#0a2a1f'
export const LIGHT_INK = '#faf9f5'
export const EMPTY_CELL = 'rgba(255,255,255,.03)'

/** Opacity of the faintest tint, and the ceiling of the strongest one. */
const MIN_ALPHA = 0.1
const ALPHA_CEILING = 0.85
/** The contrast the light ink keeps on every tint (WCAG AA for normal text). */
export const INK_CONTRAST = 4.5

/** The intensity of the smallest non-empty cell of a column, per column: tinted, but barely. */
export const FAINTEST = 0.001

/** The intensity of every cell, between 0 and 1, on the chosen scale; an empty cell is 0. */
export function intensities(values: number[][], scale: ShadeScale): number[][] {
  if (scale === 'table') {
    const max = Math.max(0, ...values.flat())
    return values.map((row) => row.map((v) => (max > 0 ? v / max : 0)))
  }
  const width = Math.max(0, ...values.map((row) => row.length))
  const ranges = Array.from({ length: width }, (_, i) => {
    const filled = values.map((row) => row[i] ?? 0).filter((v) => v > 0)
    return { min: Math.min(...filled), max: Math.max(...filled) }
  })
  return values.map((row) =>
    row.map((v, i) => {
      if (v <= 0) return 0
      const { min, max } = ranges[i]
      return max === min ? 1 : Math.max(FAINTEST, (v - min) / (max - min))
    }),
  )
}

export interface Shade {
  background: string
  ink: string
}

const tint = (hue: ShadeHue, alpha: number): string => {
  const [r, g, b] = rgbOf(SHADE_HUES[hue])
  return `rgba(${r},${g},${b},${alpha.toFixed(2)})`
}

/** The strongest opacity of a hue on which the light ink keeps its contrast, by hundredths. */
function maxAlphaOf(hue: ShadeHue): number {
  let alpha = ALPHA_CEILING
  while (alpha > MIN_ALPHA && contrastRatio(LIGHT_INK, tint(hue, alpha)) < INK_CONTRAST) alpha -= 0.01
  return Math.round(alpha * 100) / 100
}
let maxAlphas: Record<ShadeHue, number> | null = null
const maxAlpha = (hue: ShadeHue): number => {
  maxAlphas ??= { gold: maxAlphaOf('gold'), green: maxAlphaOf('green'), red: maxAlphaOf('red') }
  return maxAlphas[hue]
}

/** The background of a cell of this intensity in this hue; the ink is always the light one. */
export function shadeOf(intensity: number, hue: ShadeHue): Shade {
  if (intensity <= 0) return { background: EMPTY_CELL, ink: LIGHT_INK }
  const alpha = MIN_ALPHA + Math.min(1, intensity) * (maxAlpha(hue) - MIN_ALPHA)
  return { background: tint(hue, alpha), ink: LIGHT_INK }
}

/** The text of a cell: « 12 % », « <1 % » under one percent, nothing for an empty cell. */
export function percentLabel(percent: number): string {
  if (percent <= 0) return ''
  return percent < 1 ? '<1\u00a0%' : `${Math.round(percent)}\u00a0%`
}

/**
 * The WCAG 2 contrast ratio of two colours, `#rrggbb` or `rgba(r,g,b,a)`; a translucent
 * colour is first laid over the grid surface.
 */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(opaque(a)), luminance(opaque(b))].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

type Rgb = [number, number, number]

function rgbOf(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function opaque(color: string): Rgb {
  const m = /^rgba\(([^)]+)\)$/.exec(color)
  if (!m) return rgbOf(color)
  const [r, g, b, alpha] = m[1].split(',').map(Number)
  const surface = rgbOf(GRID_SURFACE)
  return [r, g, b].map((c, i) => c * alpha + surface[i] * (1 - alpha)) as Rgb
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number): number => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
