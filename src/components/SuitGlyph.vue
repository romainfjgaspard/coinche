<script setup lang="ts">
/**
 * A suit written in a sentence: its character (« ♠ »), or, on the game screen of an
 * ambiance that imposes its look (the Arcade), its deck's suit on the pixel grid, set on
 * the line like a letter, a pixel below the baseline (`PixelSuit`).
 */
import type { Suit } from '../game/cards'
import { SUIT_GLYPH } from '../game/display'
import { usePixelUi } from '../composables/pixelUi'
import PixelSuit from './PixelSuit.vue'

defineProps<{ suit: Suit }>()
const pixel = usePixelUi()
</script>

<template>
  <span v-if="pixel" class="inline-block align-[-0.125em]"><PixelSuit :suit="suit" /></span>
  <template v-else>{{ SUIT_GLYPH[suit] }}</template>
</template>
