/**
 * The theme of each ambiance (docs/DECOR.md): the values of the `--ambiance-*` variables
 * that the colours of `@theme` (`style.css`) read. Classic's are today's, declared on
 * `:root` in `style.css`; another ambiance's are written under its own root by
 * `themeCss`, when the ambiance is loaded. Pure.
 *
 * The colours that carry a meaning (`meaningColors.ts`) are not here: no ambiance can
 * change them. The contrast test checks them on the panels of every theme.
 */
import type { AmbianceId } from './catalog'
import { asset } from './pictures'

export const THEME_VARS = [
  'felt',
  'felt-dark',
  'ivory',
  'mist',
  'sage',
  'dusk',
  'table',
  'rim',
  'felt-edge',
  'stitch',
  'font-display',
  'font-sans',
  'font-width',
] as const
export type ThemeVar = (typeof THEME_VARS)[number]

/**
 * What an ambiance may impose on its game screen (`[data-pixel-ui]`, `style.css`): its
 * font, the size of every text and its line, the weight and the spacing, the radius and
 * the shape of every rounded corner, the least height of a button (its text may wrap), the gap between a table's columns. An ambiance without them, all but the Arcade, leaves
 * the game screen its own styles; the reading screens (rules, stats, the deal's review,
 * the decor panel) and the lobby never take them.
 */
export const PIXEL_UI_VARS = [
  'ui-font',
  'ui-text',
  'ui-line',
  'ui-weight',
  'ui-spacing',
  'ui-radius',
  'ui-corner',
  'ui-fit',
  'ui-cell-gap',
] as const
export type PixelUiVar = (typeof PIXEL_UI_VARS)[number]

/**
 * Panels (`felt`, `felt-dark`), text (`ivory` to `dusk`), the room and the table's edges, the
 * fonts; `font-width`, how wide the title font is against the app's own: the tightest lines
 * (the phone's header, the code of a table) divide their size by it, to keep to one line.
 * And, for the Arcade only, its pixel game screen (`PIXEL_UI_VARS`).
 */
export type AmbianceTheme = Record<ThemeVar, string> & Partial<Record<PixelUiVar, string>>

const FONTS = {
  'font-display': "'DM Serif Display', Georgia, serif",
  'font-sans': "'Outfit', system-ui, sans-serif",
  'font-width': '1',
}

export const CLASSIC_THEME: AmbianceTheme = {
  felt: '#0f3d2e',
  'felt-dark': '#0a2a1f',
  ivory: '#faf9f5',
  mist: '#cfe0d8',
  sage: '#8fb3a4',
  dusk: '#6f8f82',
  table: '#071d15',
  rim: '#33241a',
  'felt-edge': 'rgba(217, 164, 65, 0.22)',
  stitch: 'color-mix(in oklab, #d9a441 30%, transparent)',
  ...FONTS,
}

/** The pixel of the game screen's grid: its block's own (`--ui-pixel`), else the table's. */
const DOT = 'var(--ui-pixel, var(--ambiance-pixel))'

/** The ambiances drawn so far, apart from Classic. */
export const AMBIANCE_THEMES: Partial<Record<AmbianceId, AmbianceTheme>> = {
  /** A casino at night: wine-black panels, warm greys, the padded black rail of the table. */
  poker: {
    felt: '#211a1e',
    'felt-dark': '#151114',
    ivory: '#f6f1e7',
    mist: '#ddd5c6',
    sage: '#b3a68e',
    dusk: '#857b6a',
    table: '#0b090a',
    rim: '#141012',
    'felt-edge': 'rgba(217, 164, 65, 0.34)',
    stitch: 'color-mix(in oklab, #d9a441 42%, transparent)',
    ...FONTS,
  },
  /** A bar's back room: dark stained wood, warm cream text under a hanging lamp. */
  foyer: {
    felt: '#2e2017',
    'felt-dark': '#20160f',
    ivory: '#fbf2e2',
    mist: '#ead7bb',
    sage: '#c2a682',
    dusk: '#957c60',
    table: '#130d09',
    rim: '#2a1a10',
    'felt-edge': 'rgba(255, 214, 160, 0.10)',
    stitch: 'transparent',
    ...FONTS,
  },
  /**
   * An arcade at night: blue-black panels, pale lilac text, the pink neon of the table's
   * line; the titles in a pixel font, the running text in the app's own.
   */
  neon: {
    felt: '#171a38',
    'felt-dark': '#0f1128',
    ivory: '#f5f3ff',
    mist: '#d6d8f7',
    sage: '#a3a9e0',
    dusk: '#7a80b8',
    table: '#05060f',
    rim: '#0b0c1a',
    'felt-edge': 'rgba(255, 79, 216, 0.35)',
    stitch: '#ff4fd8',
    'font-display': "'Silkscreen', ui-monospace, monospace",
    'font-sans': FONTS['font-sans'],
    'font-width': '1.57',
    // The game screen in the pixel font, only ever 8 pixels of the grid high (A4, A9),
    // its corners cut by one pixel; in a zoomed block, divided by its zoom (`zoomed`); in a
    // block with a pixel of its own (`--ui-pixel`: the bidding panel and its history on a
    // PC, Q6), on that pixel. Its letters are wide: a button whose text wraps to two lines
    // grows to hold them, a table's columns keep four pixels apart.
    'ui-font': "'Silkscreen', ui-monospace, monospace",
    'ui-text': `calc(8 * ${DOT} / var(--ui-zoom, 1))`,
    'ui-line': `calc(10 * ${DOT} / var(--ui-zoom, 1))`,
    'ui-weight': '400',
    'ui-spacing': '0',
    'ui-radius': `calc(${DOT} / var(--ui-zoom, 1))`,
    'ui-corner': 'notch',
    'ui-fit': 'max-content',
    'ui-cell-gap': `calc(4 * ${DOT} / var(--ui-zoom, 1))`,
  },
  /**
   * A table under the leaves: deep foliage panels, a warm cream text, the sun's yellow and
   * the madras's orange for the faint text and the labels; a cream hem on the cloth.
   */
  jungle: {
    felt: '#16392a',
    'felt-dark': '#0e2a1d',
    ivory: '#fdf8e8',
    mist: '#f1e2bd',
    sage: '#e7bf5c',
    dusk: '#c9894a',
    table: '#0a1d13',
    rim: '#3b2a12',
    'felt-edge': 'rgba(240, 196, 84, 0.3)',
    stitch: 'color-mix(in oklab, #f6e7c0 60%, transparent)',
    ...FONTS,
  },
}

/** Whether an ambiance imposes its look on the game screen (`PIXEL_UI_VARS`): the Arcade. */
export const hasPixelUi = (id: AmbianceId): boolean => AMBIANCE_THEMES[id]?.['ui-font'] !== undefined

/**
 * The fonts an ambiance brings, served from `public/fonts/` (licences in its
 * `LICENCE.md`): declared with its theme, so that the browser fetches one only when the
 * ambiance shows a text in it.
 */
export const AMBIANCE_FONTS: Partial<Record<AmbianceId, AmbianceFont>> = {
  neon: { family: 'Silkscreen', file: 'fonts/silkscreen.ttf' },
}

export interface AmbianceFont {
  family: string
  file: string
}

/**
 * The rule that gives an ambiance its values, outweighing Classic's `:root` wherever it
 * lands, after the font it brings, if any.
 */
export function themeCss(id: AmbianceId, theme: AmbianceTheme): string {
  const declare = (names: readonly (ThemeVar | PixelUiVar)[]) =>
    names
      .filter((name) => theme[name] !== undefined)
      .map((name) => `--ambiance-${name}:${theme[name]};`)
      .join('')
  const root = `:root[data-ambiance='${id}']`
  const ui = declare(PIXEL_UI_VARS)
  // A variable takes the zoom, and the pixel, where it is declared: the game screen's are
  // declared again in every zoomed block (`zoomed`) or one with its own pixel.
  const pixelUi = ui ? `${root},${root} :is([style*='--ui-zoom'],[style*='--ui-pixel']){${ui}}` : ''
  const font = AMBIANCE_FONTS[id]
  const face = font
    ? `@font-face{font-family:'${font.family}';src:url("${asset(font.file)}") format('truetype');font-display:swap}`
    : ''
  return `${face}${root}{${declare(THEME_VARS)}}${pixelUi}`
}
