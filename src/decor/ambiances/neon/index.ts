/**
 * The Arcade (docs/DECOR.md): a cocktail arcade cabinet, its top of black glass over a
 * dim attract screen, all on one grid of pixels: its frame and its pink and cyan neon,
 * a coin slot and a monster by each player, the score under the glass, its own strike
 * (a pixel fist, a blinking banner, sparks). Everything is
 * drawn by the app: no picture to load. Its theme and its pixel font are in `themes.ts`; its back in
 * `arcadeArt.ts`.
 */
import type { AmbianceKit } from '../kit'
import NeonFrame from './NeonFrame.vue'
import NeonObjects from './NeonObjects.vue'
import NeonStrike from './NeonStrike.vue'
import { GLASS, NEON_TABLE } from './surface'

const kit: AmbianceKit = {
  Objects: NeonObjects,
  surface: GLASS,
  table: NEON_TABLE,
  Frame: NeonFrame,
  Strike: NeonStrike,
}

export default kit
