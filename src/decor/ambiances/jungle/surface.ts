/**
 * The Jungle's table (docs/DECOR.md): a softened madras cloth, a picture made with
 * ChatGPT (its weave is in it), repeated, under the shade the leaves cast on its edges.
 * Laid like a felt (`feltLooks.ts`): CSS backgrounds over a cloth. The spots of sunlight
 * coming through the leaves are drawn over it by its objects (`Dapples.vue`), which move.
 * Pure.
 */
import type { FeltLook } from '../../feltLooks'
import { JUNGLE_CLOTH, asset } from '../../pictures'

/** The shade of the leaves around the table, its middle in the light. */
const SHADE = 'radial-gradient(ellipse 92% 88% at 50% 50%, transparent 58%, rgba(6,26,12,.42) 100%)'

export const MADRAS: FeltLook = {
  cloth: JUNGLE_CLOTH.cloth,
  layers: () => `${SHADE},url("${asset(JUNGLE_CLOTH.file)}")`,
  sizes: () => `auto,${JUNGLE_CLOTH.tile}px ${JUNGLE_CLOTH.tile}px`,
}
