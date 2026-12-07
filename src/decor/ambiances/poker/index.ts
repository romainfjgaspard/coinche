/**
 * The poker ambiance (docs/DECOR.md): the chosen felt on a rounded casino table
 * (`POKER_TABLE`), a line printed inside its padded rail, the score in stacks of chips,
 * the pot, a casino back. Its theme is in `themes.ts`; the dealer's poker button is drawn
 * by `DealerChip.vue`.
 */
import { POKER_TABLE } from '../../poker'
import type { AmbianceKit } from '../kit'
import PokerObjects from './PokerObjects.vue'

const kit: AmbianceKit = {
  Objects: PokerObjects,
  table: POKER_TABLE,
}

export default kit
