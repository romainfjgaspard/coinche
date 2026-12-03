/**
 * The ambiances drawn so far, each in a chunk of its own, loaded when it is first shown
 * (docs/DECOR.md). Classic has none: today's table needs nothing more.
 */
import type { AmbianceId } from '../catalog'
import type { AmbianceKit } from './kit'

export const KIT_LOADERS: Partial<Record<AmbianceId, () => Promise<AmbianceKit>>> = {
  poker: () => import('./poker').then((m) => m.default),
  foyer: () => import('./foyer').then((m) => m.default),
}
