<script setup lang="ts">
/**
 * A suit symbol, drawn as on the court cards, in the colour of the text. On the game
 * screen of an ambiance that imposes its look (the Arcade), the suit of its own deck, on
 * its pixel grid (`PixelSuit`), the pip's suit where the symbol is drawn large (`large`:
 * the bid's suit buttons); a playing card keeps its deck's drawing (`PlayingCard`).
 */
import { computed } from 'vue'
import type { Suit } from '../game/cards'
import { SUIT_PATH } from '../game/suitPaths'
import { usePixelUi } from '../composables/pixelUi'
import PixelSuit from './PixelSuit.vue'

const props = withDefaults(defineProps<{ suit: Suit; large?: boolean }>(), { large: false })
const path = computed(() => SUIT_PATH[props.suit])
const pixel = usePixelUi()
</script>

<template>
  <PixelSuit v-if="pixel" :suit="suit" :large="large" />
  <svg
    v-else
    :viewBox="path.viewBox"
    preserveAspectRatio="xMidYMid meet"
    fill="currentColor"
    aria-hidden="true"
    class="block"
  >
    <path :d="path.d" />
  </svg>
</template>
