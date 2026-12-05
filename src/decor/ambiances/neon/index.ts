/**
 * The Arcade (docs/DECOR.md): a cocktail arcade cabinet, its top of black glass over a
 * dim attract screen, a pink and cyan neon line, a pile of coins in front of each player,
 * the monster and its lives, the score under the glass. Everything is drawn by the app:
 * no picture to load. Its theme and its pixel font are in `themes.ts`; its back in
 * `arcadeArt.ts`.
 */
import type { AmbianceKit } from '../kit'
import NeonObjects from './NeonObjects.vue'
import { GLASS, NEON_TABLE } from './surface'

const kit: AmbianceKit = {
  Objects: NeonObjects,
  surface: GLASS,
  table: NEON_TABLE,
}

export default kit
