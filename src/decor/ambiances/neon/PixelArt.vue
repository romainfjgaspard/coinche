<script setup lang="ts">
/**
 * A sprite drawn crisp (`pixels.ts`): one rectangle per run of a colour, each pixel
 * `scale` CSS pixels wide, in the Arcade's colours (`ARCADE_INK`) or those given. A glow
 * of its own colour may shine under it, as on a screen.
 */
import { computed } from 'vue'
import { ARCADE_INK } from '../../arcadeArt'
import { type Sprite, spriteRuns, spriteSize } from '../../pixels'

const props = withDefaults(
  defineProps<{ sprite: Sprite; scale: number; ink?: Readonly<Record<string, string>>; glow?: string }>(),
  { ink: () => ARCADE_INK, glow: undefined },
)

const size = computed(() => spriteSize(props.sprite))
const runs = computed(() => spriteRuns(props.sprite))
</script>

<template>
  <svg
    class="block overflow-visible"
    :width="size.w * scale"
    :height="size.h * scale"
    :viewBox="`0 0 ${size.w} ${size.h}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
    :style="glow ? { filter: `drop-shadow(0 0 ${Math.max(1, scale)}px ${glow})` } : undefined"
  >
    <rect v-for="(r, i) in runs" :key="i" :x="r.x" :y="r.y" :width="r.w" height="1" :fill="ink[r.c] ?? r.c" />
  </svg>
</template>
