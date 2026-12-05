/**
 * What an ambiance brings to the table, loaded only when it is shown (docs/DECOR.md): its
 * objects, its surface when it has no felt, and the shape of its table. Its own back is a
 * picture (`pictures.ts`), shown by `CardBack.vue`.
 * Its theme is not here: `themes.ts` holds every theme, a few lines each, so that the
 * colours are on from the first frame.
 */
import type { Component } from 'vue'
import type { FeltLook } from '../feltLooks'

export interface AmbianceKit {
  /**
   * The objects laid on the table, over the surface and under the cards (props: `shape`,
   * `scene`, and `strike` while the coinche strikes the table, for them to react).
   */
  Objects: Component
  /** The surface of an ambiance without a felt. */
  surface?: FeltLook
  /**
   * The PC table of an ambiance that reshapes it, in units of the layout (1 in 1920 × 1080):
   * the rounding of its corners, how far the blocks near them stand in from the edge, and
   * the inset of the line printed inside the rim. The phone draws the same line.
   */
  table?: AmbianceTable
}

export interface AmbianceTable {
  corner: number
  blockInset: number
  line: number
  /** How its line is drawn beyond its colour (`--ambiance-stitch`): a glow, a second line. */
  lineStyle?: Partial<Record<'boxShadow' | 'outline' | 'outlineOffset', string>>
  /** The rounding of the line on the phone; the casino's oval by default. */
  phoneRadius?: string
  /** The line breathes slowly, cut by `prefers-reduced-motion` (`neon-breathe`, `style.css`). */
  breathes?: boolean
}
