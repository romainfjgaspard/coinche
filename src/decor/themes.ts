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
] as const
export type ThemeVar = (typeof THEME_VARS)[number]
/** Panels (`felt`, `felt-dark`), text (`ivory` to `dusk`), the room and the table's edges, the fonts. */
export type AmbianceTheme = Record<ThemeVar, string>

const FONTS = {
  'font-display': "'DM Serif Display', Georgia, serif",
  'font-sans': "'Outfit', system-ui, sans-serif",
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
}

/** The rule that gives an ambiance its values, outweighing Classic's `:root` wherever it lands. */
export function themeCss(id: AmbianceId, theme: AmbianceTheme): string {
  const vars = THEME_VARS.map((name) => `--ambiance-${name}:${theme[name]};`).join('')
  return `:root[data-ambiance='${id}']{${vars}}`
}
