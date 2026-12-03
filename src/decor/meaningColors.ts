/**
 * The colours that carry a meaning (docs/DECOR.md), the same in every ambiance: Nous in
 * gold, Eux in blue, the red suits, made and down, and the players' colours of the stats.
 * They are written in `@theme` of `style.css` and in `composables/playerColors.ts`; this
 * list is what the contrast test checks every ambiance against.
 */
import { PALETTE } from '../composables/playerColors'

export const MEANING_COLORS = {
  gold: '#d9a441',
  them: '#7fa8c9',
  'red-card': '#c0392b',
  good: '#52a884',
  bad: '#cc6b4a',
} as const

/** Every colour a player can take in the stats. */
export const PLAYER_COLORS: readonly string[] = PALETTE
