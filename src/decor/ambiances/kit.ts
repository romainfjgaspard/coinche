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
   * the inset of the line printed inside the rim (the phone draws the same line); without
   * a line, the table keeps the stitching, its corners following the table's.
   */
  table?: AmbianceTable
  /**
   * The table's frame, drawn by the kit itself on its own grid in place of the rim's
   * colour, the felt's edging and the line (the Arcade's pixel neon). Props: `shape`
   * (`phone` or `pc`), `unit`, the glass's `width` and `height` inside the rim, the
   * `line`'s insets and rounding, on the PC the `rim`, and `strike`. Laid over the glass,
   * under the objects; the table keeps an invisible line of the same box for the checks.
   */
  Frame?: Component
  /**
   * The coinche's strike drawn by the kit itself, in place of the fist and the stamp of
   * `CoincheStrike.vue` (the Arcade's pixel fist and banner). Same props: `strike`,
   * `spots`, `shape`.
   */
  Strike?: Component
}

/**
 * How much thicker than the others a padded table's rail is, in units of the layout:
 * outwards into the room, inwards over the felt. Only by as much as the room keeps free
 * around the table, and clear of its line: the felt, its line and the blocks laid on it
 * keep their place.
 */
export interface RailPadding {
  outward: number
  inward: number
}

export interface AmbianceTable {
  /** 0 for a square table, its rail mitred at the corners like a frame. */
  corner: number
  blockInset: number
  line?: number
  /** How its line is drawn beyond its colour (`--ambiance-stitch`): a glow, a second line. */
  lineStyle?: Partial<Record<'boxShadow' | 'outline' | 'outlineOffset', string>>
  /** The rounding of the line on the phone; the casino's oval by default. */
  phoneRadius?: string
  /** The line breathes slowly, cut by `prefers-reduced-motion` (`neon-breathe`, `style.css`). */
  breathes?: boolean
  /** A thicker rail than the others (the Poker's padding, the Jungle's cane): see `RailPadding`. */
  rail?: RailPadding
  /** Without a line, how far in from the rim its stitching runs (12 by default). */
  stitch?: number
}

/**
 * The PC rail of a table, in pixels: how far it reaches out beyond the table's box and in
 * over its felt, and its whole thickness, from today's (`rim`) at the layout's scale (`u`).
 */
export function pcRail(rim: number, u: number, table?: AmbianceTable) {
  const outward = Math.round((table?.rail?.outward ?? 0) * u)
  const inward = Math.round((table?.rail?.inward ?? 0) * u)
  return { outward, inward, thickness: rim + outward + inward }
}
