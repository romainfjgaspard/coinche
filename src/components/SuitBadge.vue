<script setup lang="ts">
/**
 * The ivory badge that carries a trump suit, or SA / TA. One badge for the whole app:
 * every screen used to have its own, with a font character never centred.
 *
 * The symbol takes a little over two thirds of the disc, with margins equal to the pixel.
 * Centred by its frame, the heart looked too high: its mass is at the top (centre of mass
 * 10.8 % above the centre of its frame, measured on 21/10/2026). It goes down by half that
 * gap, the usual optical adjustment; the three others are balanced.
 *
 * On the game screen of an ambiance that imposes its look (the Arcade), a square of its
 * grid, its corners cut by a pixel, the suit of its deck two pixels in from each side: the
 * index's suit, or the pip's on a large badge (the contract), sized in the text's eighths
 * like the letters (`PixelSuit`).
 */
import { computed } from 'vue'
import type { Declaration } from '../game/bidding'
import type { Suit } from '../game/cards'
import { isRed } from '../game/display'
import { usePixelUi } from '../composables/pixelUi'
import SuitIcon from './SuitIcon.vue'
import PixelSuit from './PixelSuit.vue'

const props = withDefaults(defineProps<{ suit: Declaration; size?: number }>(), { size: 24 })

const text = computed(() => props.suit === 'sa' || props.suit === 'ta')
/** The suit, when it is one: SA and TA are written in letters. */
const color = computed<Suit | null>(() => (text.value ? null : (props.suit as Suit)))
/** The symbol: 68 % of the disc, rounded to leave the same margin on each side. */
const iconSize = computed(() => {
  const margin = Math.round((props.size * (1 - 0.68)) / 2)
  return props.size - 2 * margin
})
/** The optical offset, downwards, as a share of the symbol's size. */
const OPTICAL_DROP: Record<Suit, number> = { h: 0.054, s: 0, d: 0, c: 0 }
/**
 * The diamond is narrow (51 % of the disc in width, against 60 to 69 % for the others): at
 * the same height, it looked smaller. It grows a notch.
 */
const OPTICAL_SCALE: Record<Suit, number> = { h: 1, s: 1, d: 1.12, c: 1 }
const transform = computed(() => {
  if (!color.value) return undefined
  const parts = [
    drop.value ? `translateY(${drop.value}px)` : '',
    OPTICAL_SCALE[color.value] !== 1 ? `scale(${OPTICAL_SCALE[color.value]})` : '',
  ].filter(Boolean)
  return parts.length ? parts.join(' ') : undefined
})
const drop = computed(() =>
  color.value ? Math.round(iconSize.value * OPTICAL_DROP[color.value] * 10) / 10 : 0,
)
const label = computed(() =>
  props.suit === 'sa'
    ? 'sans-atout'
    : props.suit === 'ta'
      ? 'tout-atout'
      : { s: 'pique', h: 'cœur', d: 'carreau', c: 'trèfle' }[props.suit],
)

const pixel = usePixelUi()
/** On the grid, a large badge (the contract's) carries the pip's suit, 9 × 9, else the index's, 7 × 7. */
const large = computed(() => props.size >= 30)
/** The badge's side on the grid, in pixels of the grid: the suit and two pixels around it. */
const side = computed(() => (large.value ? 13 : 11))
</script>

<template>
  <span
    v-if="pixel"
    role="img"
    :aria-label="label"
    class="inline-flex shrink-0 items-center justify-center rounded-sm bg-ivory"
    :class="color && isRed(color) ? 'text-red-card' : 'text-felt-dark'"
    :style="{
      width: text ? undefined : `${side / 8}em`,
      minWidth: `${side / 8}em`,
      height: `${side / 8}em`,
      padding: text ? '0 0.25em' : undefined,
    }"
  >
    <template v-if="!color">{{ suit.toUpperCase() }}</template>
    <PixelSuit v-else :suit="color" :large="large" />
  </span>
  <span
    v-else
    role="img"
    :aria-label="label"
    class="inline-flex shrink-0 items-center justify-center rounded-full bg-ivory leading-none font-bold"
    :class="color && isRed(color) ? 'text-red-card' : 'text-felt-dark'"
    :style="{
      width: text ? undefined : `${size}px`,
      minWidth: `${size}px`,
      height: `${size}px`,
      padding: text ? `0 ${Math.round(size * 0.2)}px` : undefined,
      fontSize: `${Math.round(size * 0.5)}px`,
    }"
  >
    <template v-if="!color">{{ suit.toUpperCase() }}</template>
    <SuitIcon
      v-else
      :suit="color"
      :style="{
        width: `${iconSize}px`,
        height: `${iconSize}px`,
        transform,
      }"
    />
  </span>
</template>
