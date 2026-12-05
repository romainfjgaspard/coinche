/**
 * The Arcade's table (docs/DECOR.md): a cocktail arcade cabinet seen from above, its top
 * of black glass, the screen glowing faintly under it, fine scanlines, the glass catching a
 * little light; a pink neon line where the felt has its stitching, a cyan one around it,
 * breathing slowly. Laid like a felt (`feltLooks.ts`): CSS backgrounds over a cloth, no
 * picture to load. Dim on purpose: the cards are read over it. Pure.
 */
import type { FeltLook } from '../../feltLooks'
import type { AmbianceTable } from '../kit'

/** The edges of the glass in the shade, the glass's sheen, the scanlines, the screen's glow. */
const LAYERS =
  'radial-gradient(ellipse 92% 88% at 50% 50%, transparent 56%, rgba(0,0,0,.55) 100%),' +
  'linear-gradient(118deg, rgba(255,255,255,.05), rgba(255,255,255,0) 34%, rgba(255,255,255,0) 68%, rgba(255,255,255,.03)),' +
  'repeating-linear-gradient(0deg, rgba(255,255,255,.022) 0 1px, transparent 1px 3px),' +
  'radial-gradient(ellipse 62% 56% at 50% 50%, rgba(72,48,196,.3), rgba(44,30,128,.1) 56%, transparent 82%)'

export const GLASS: FeltLook = {
  cloth: '#07071a',
  layers: () => LAYERS,
  sizes: () => 'auto,auto,auto,auto',
}

/**
 * Today's rounded table, its line where the stitching runs (12 u in from the rail): a pink
 * neon tube with its glow, and a thin cyan tube around it.
 */
export const NEON_TABLE: AmbianceTable = {
  corner: 44,
  blockInset: 0,
  line: 12,
  lineStyle: {
    boxShadow: '0 0 4px #ff4fd8, 0 0 12px rgba(255,79,216,.55), inset 0 0 4px rgba(255,79,216,.7)',
    outline: '1px solid #36e6ff',
    outlineOffset: '4px',
  },
  phoneRadius: '18px',
  breathes: true,
}
