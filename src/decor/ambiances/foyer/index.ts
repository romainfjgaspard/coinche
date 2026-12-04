/**
 * The foyer ambiance (docs/DECOR.md): no felt, old wood under a hanging lamp, a demi in
 * front of each player, the ashtray, the slate, a coaster for a back. Its theme is in
 * `themes.ts`.
 */
import type { AmbianceKit } from '../kit'
import FoyerObjects from './FoyerObjects.vue'
import { WOOD } from './surface'

const kit: AmbianceKit = {
  Objects: FoyerObjects,
  surface: WOOD,
}

export default kit
