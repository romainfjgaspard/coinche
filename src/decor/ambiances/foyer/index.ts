/**
 * The foyer ambiance (docs/DECOR.md): no felt, old wood under a hanging lamp, a demi in
 * front of each player, the ashtray, the slate, a coaster for a back. Its theme is in
 * `themes.ts`.
 */
import type { AmbianceKit } from '../kit'
import CoasterBack from './CoasterBack.vue'
import FoyerObjects from './FoyerObjects.vue'
import { WOOD } from './surface'

const kit: AmbianceKit = {
  Objects: FoyerObjects,
  Back: CoasterBack,
  backBase: '#efe2c4',
  surface: WOOD,
}

export default kit
