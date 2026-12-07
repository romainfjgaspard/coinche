/**
 * The Arcade's table (docs/DECOR.md): a cocktail arcade cabinet seen from above, its top
 * of black glass, the screen glowing faintly under it, the glass catching a little light;
 * its scanlines and its pixel neon are the kit's frame (`NeonFrame.vue`). Laid like a felt
 * (`feltLooks.ts`): CSS backgrounds over a cloth, no picture to load. Dim on purpose: the
 * cards are read over it. Pure.
 */
import type { FeltLook } from '../../feltLooks'
import type { AmbianceTable } from '../kit'

/**
 * The edges of the glass in the shade, the glass's sheen, the screen's glow; its scanlines
 * are drawn by the frame, on the grid of pixels.
 */
const LAYERS =
  'radial-gradient(ellipse 92% 88% at 50% 50%, transparent 56%, rgba(0,0,0,.55) 100%),' +
  'linear-gradient(118deg, rgba(255,255,255,.05), rgba(255,255,255,0) 34%, rgba(255,255,255,0) 68%, rgba(255,255,255,.03)),' +
  'radial-gradient(ellipse 62% 56% at 50% 50%, rgba(72,48,196,.3), rgba(44,30,128,.1) 56%, transparent 82%)'

export const GLASS: FeltLook = {
  cloth: '#07071a',
  layers: () => LAYERS,
  sizes: () => 'auto,auto,auto',
}

/**
 * Today's rounded table, its line where the stitching runs (12 u in from the rail), drawn
 * by the kit's frame on the grid of pixels (`NeonFrame.vue`): a pink neon tube and a cyan
 * one around it, rounded at 18 px on the phone.
 */
export const NEON_TABLE: AmbianceTable = {
  corner: 44,
  blockInset: 0,
  line: 12,
  phoneRadius: '18px',
}
