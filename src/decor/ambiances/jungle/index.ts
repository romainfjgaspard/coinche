/**
 * The Jungle (docs/DECOR.md): a warm madras cloth in a bamboo rail, great leaves
 * leaning in from the edges of the screen, a coconut in front of each player, a parrot
 * perched on a corner of the rail, fruits on the others, the score painted on a sign, the
 * sunlight through the leaves. Its pictures were made with ChatGPT (`pictures.ts`); the
 * app draws what moves: the milk going down, the light, the painted score. Its PC table is
 * square, a frame of bamboo. Its theme is in
 * `themes.ts`; its rail in `edgeLooks.ts`; its back is a picture.
 */
import { JUNGLE_TABLE } from '../../jungle'
import type { AmbianceKit } from '../kit'
import JungleObjects from './JungleObjects.vue'
import { MADRAS } from './surface'

const kit: AmbianceKit = {
  Objects: JungleObjects,
  surface: MADRAS,
  table: JUNGLE_TABLE,
}

export default kit
