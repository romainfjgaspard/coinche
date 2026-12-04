/**
 * The foyer's table (docs/DECOR.md): old planks, a picture made with ChatGPT (its grain,
 * its scratches and the faint rings of glasses are in it), repeated, under the warm light
 * of a hanging lamp on the middle and the edges in the shade. Laid like a felt
 * (`feltLooks.ts`): CSS backgrounds over a cloth. Pure.
 */
import type { FeltLook } from '../../feltLooks'
import { FOYER_WOOD, FOYER_WOOD_TILE, asset } from '../../pictures'

/** The hanging lamp's light on the middle, and the edges of the table in the shade. */
const LAMP =
  'radial-gradient(ellipse 58% 52% at 50% 46%, rgba(255,196,120,.24), rgba(255,170,90,.07) 55%, transparent 78%),' +
  'radial-gradient(ellipse 90% 85% at 50% 46%, transparent 52%, rgba(8,4,2,.55) 100%)'

export const WOOD: FeltLook = {
  cloth: FOYER_WOOD.cloth,
  layers: (o) => `${LAMP},url("${asset(FOYER_WOOD[o])}")`,
  sizes: () => `auto,auto,${FOYER_WOOD_TILE}px ${FOYER_WOOD_TILE}px`,
}
