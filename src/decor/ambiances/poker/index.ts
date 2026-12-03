/**
 * The poker ambiance (docs/DECOR.md): the chosen felt on a rounded casino table, a line
 * printed inside its rim, the score in stacks of chips, the pot, a casino back. Its theme
 * is in `themes.ts`; the dealer's poker button is drawn by `DealerChip.vue`.
 */
import type { AmbianceKit } from '../kit'
import CasinoBack from './CasinoBack.vue'
import PokerObjects from './PokerObjects.vue'

const kit: AmbianceKit = {
  Objects: PokerObjects,
  Back: CasinoBack,
  backBase: '#8e1523',
  table: { corner: 160, blockInset: 100, line: 20 },
}

export default kit
