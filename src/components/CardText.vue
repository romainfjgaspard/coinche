<script setup lang="ts">
/**
 * A card named in a text (« 8♠ », « V♥ »): a small ivory label, the rank and the suit in
 * red or black, like the contract's reminder. Without a background, black did not read on
 * the felt, and everything ended up white. On the Arcade's game screen, the suit is its
 * deck's, on the pixel grid (`SuitGlyph`).
 */
import { computed } from 'vue'
import type { Card } from '../game/cards'
import { SUIT_GLYPH } from '../game/display'
import { usePixelUi } from '../composables/pixelUi'
import SuitGlyph from './SuitGlyph.vue'

const props = defineProps<{ card: Card }>()
const NAMES: Record<string, string> = { J: 'V', Q: 'D', K: 'R', A: 'A' }
const suit = computed(() => props.card.slice(-1) as 's' | 'h' | 'd' | 'c')
const rank = computed(() => {
  const r = props.card.slice(0, -1)
  return NAMES[r] ?? r
})
const pixel = usePixelUi()
</script>

<template>
  <span
    class="inline-flex items-center rounded-[4px] bg-ivory px-1 py-px align-baseline text-[0.92em] leading-tight font-bold whitespace-nowrap"
    :class="suit === 'h' || suit === 'd' ? 'text-red-card' : 'text-felt-dark'"
    ><template v-if="pixel">{{ rank }}<SuitGlyph :suit="suit" /></template
    ><template v-else>{{ rank + SUIT_GLYPH[suit] }}</template></span
  >
</template>
