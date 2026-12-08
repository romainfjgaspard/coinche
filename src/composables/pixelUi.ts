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
  const decor = useDecor()
  return computed(() => inside && hasPixelUi(decor.shown.ambiance))
}

/**
 * A zoom put on a block of the game screen, told to its texts (`--ui-zoom`): a text the
 * ambiance sizes on its grid (the Arcade's pixel font) divides its size by it, to stay on
 * the grid once zoomed.
 */
export const zoomed = (zoom: number): Record<string, number> => ({ zoom, '--ui-zoom': zoom })
