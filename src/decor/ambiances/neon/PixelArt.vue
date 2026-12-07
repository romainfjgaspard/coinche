<script setup lang="ts">
/**
 * A sprite drawn crisp on the Arcade's grid (`pixels.ts`): one rectangle per run of a
 * colour, each pixel `pixel` screen pixels wide, a whole number, in the Arcade's colours
 * (`ARCADE_INK`) or those given. A glow is part of the sprite (`halo`), never a blur.
 */
import { computed } from 'vue'
import { ARCADE_INK } from '../../arcadeArt'
import { type Sprite, mergeRuns, spriteRuns, spriteSize } from '../../pixels'

const props = withDefaults(
  defineProps<{ sprite: Sprite; pixel: number; ink?: Readonly<Record<string, string>> }>(),
  { ink: () => ARCADE_INK },
)

const size = computed(() => spriteSize(props.sprite))
const rects = computed(() => mergeRuns(spriteRuns(props.sprite)))
</script>

<template>
  <svg
    class="block overflow-visible"
    :width="size.w * pixel"
    :height="size.h * pixel"
    :viewBox="`0 0 ${size.w} ${size.h}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect
      v-for="(r, i) in rects"
      :key="i"
      :x="r.x"
      :y="r.y"
      :width="r.w"
      :height="r.h"
      :fill="ink[r.c] ?? r.c"
    />
  </svg>
</template>
