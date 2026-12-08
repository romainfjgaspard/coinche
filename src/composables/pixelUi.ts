/**
 * The game screen, which its ambiance may impose its look on (`PixelUi.vue`, docs/DECOR.md):
 * the windows it opens lie outside it in the page, and ask here whether they open from it;
 * its components ask whether the look is on, to make room for its wider letters.
 */
import { type ComputedRef, type InjectionKey, computed, inject } from 'vue'
import { hasPixelUi } from '../decor/themes'
import { useDecor } from '../stores/decor'

export const PIXEL_UI: InjectionKey<boolean> = Symbol('pixel-ui')

/** Whether the ambiance shown imposes its look here: on the game screen, at the Arcade. */
export function usePixelUi(): ComputedRef<boolean> {
  const inside = inject(PIXEL_UI, false)
  if (!inside) return computed(() => false)
  const decor = useDecor()
  return computed(() => hasPixelUi(decor.shown.ambiance))
}

/**
 * A zoom put on a block of the game screen, told to its texts (`--ui-zoom`): a text the
 * ambiance sizes on its grid (the Arcade's pixel font) divides its size by it, to stay on
 * the grid once zoomed. `pixel`, in screen pixels: the block's own pixel of the grid
 * (`--ui-pixel`), in place of the table's.
 */
export const zoomed = (zoom: number, pixel?: number): Record<string, number | string> => ({
  zoom,
  '--ui-zoom': zoom,
  ...(pixel === undefined ? {} : { '--ui-pixel': `${pixel}px` }),
})

/**
 * The pixel of the blocks read line by line on a PC, the bidding panel and its history: the
 * phone's, two screen pixels, their text about the Classic's size, the names whole (Q6).
 */
export const READING_PIXEL = 2
