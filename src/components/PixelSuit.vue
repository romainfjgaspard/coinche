<script setup lang="ts">
/**
 * A suit as the Arcade deck draws it (`arcadeDeck.ts`), on the game screen's grid: one
 * pixel of the sprite is an eighth of the text's size (the pixel font is 8 pixels of the
 * grid high), so that the suit stands on the letters' grid, in a block on its own pixel
 * too (`READING_PIXEL`). The index's suit, 7 × 7, or the pip's, 9 × 9, for the contract;
 * in the ink of the text.
 */
import { computed } from 'vue'
import type { Suit } from '../game/cards'
import { indexSuit, pipSuit } from '../decor/arcadeDeck'
import { mergeRuns, spriteRuns, spriteSize } from '../decor/pixels'

const props = withDefaults(defineProps<{ suit: Suit; large?: boolean }>(), { large: false })

const sprite = computed(() => (props.large ? pipSuit(props.suit) : indexSuit(props.suit)))
const size = computed(() => spriteSize(sprite.value))
const rects = computed(() => mergeRuns(spriteRuns(sprite.value)))
</script>

<template>
  <svg
    :viewBox="`0 0 ${size.w} ${size.h}`"
    :style="{ width: `${size.w / 8}em`, height: `${size.h / 8}em` }"
    class="block shrink-0"
    shape-rendering="crispEdges"
    fill="currentColor"
    aria-hidden="true"
    data-pixel-suit
  >
    <rect v-for="(r, i) in rects" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" />
  </svg>
</template>
