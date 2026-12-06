/**
 * The ambiances drawn so far, each in a chunk of its own, loaded when it is first shown
 * (docs/DECOR.md), with the pictures of its objects. Classic has none: today's table needs nothing more.
 */
import type { AmbianceId } from '../catalog'
import { ambiancePictures } from '../pictures'
import { preloadPictures } from '../preload'
import type { AmbianceKit } from './kit'

/** A kit, once its code and its pictures are both loaded: no chip nor demi shows blank. */
const withPictures = (ambiance: AmbianceId, kit: Promise<{ default: AmbianceKit }>) =>
  Promise.all([kit, preloadPictures(ambiancePictures(ambiance))]).then(([m]) => m.default)

export const KIT_LOADERS: Partial<Record<AmbianceId, () => Promise<AmbianceKit>>> = {
  poker: () => withPictures('poker', import('./poker')),
  foyer: () => withPictures('foyer', import('./foyer')),
  neon: () => withPictures('neon', import('./neon')),
  jungle: () => withPictures('jungle', import('./jungle')),
}
