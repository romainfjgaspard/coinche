/**
 * The Jungle (docs/DECOR.md): a softened madras cloth in a bamboo rail, great leaves
 * leaning in from the edges of the screen, a coconut in front of each player, a parrot,
 * a few fruits, the score painted on a sign, the sunlight through the leaves and a shower
 * now and then. Its pictures were made with ChatGPT (`pictures.ts`); the app draws what
 * moves: the milk going down, the light, the drops, the painted score. Its PC table is
 * square, a frame of bamboo. Its theme is in
 * `themes.ts`; its rail in `edgeLooks.ts`; its back is a picture.
 */
import type { AmbianceKit } from '../kit'
import JungleObjects from './JungleObjects.vue'
import { MADRAS } from './surface'

const kit: AmbianceKit = {
  Objects: JungleObjects,
  surface: MADRAS,
  table: { corner: 0, blockInset: 0 },
}

export default kit
