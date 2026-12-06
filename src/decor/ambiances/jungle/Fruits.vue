<script setup lang="ts">
/**
 * A few fruits on the cloth (docs/DECOR.md), pictures (`pictures.ts`): a mango, a lime
 * cut in two, a hibiscus flower, laid together in a box `width` wide, 0.6 as high.
 */
import { JUNGLE_PICTURES, asset } from '../../pictures'

defineProps<{ width: number }>()

/** Each piece's place in the box, in percent, and its turn. */
const PIECES = [
  { file: JUNGLE_PICTURES.mango, left: 0, top: 4, width: 34, turn: -24 },
  { file: JUNGLE_PICTURES.lime, left: 30, top: 50, width: 40, turn: 8 },
  { file: JUNGLE_PICTURES.hibiscus, left: 63, top: 2, width: 37, turn: 14 },
] as const
</script>

<template>
  <div class="relative" :style="{ width: `${width}px`, height: `${width * 0.6}px` }" aria-hidden="true">
    <img
      v-for="p in PIECES"
      :key="p.file"
      :src="asset(p.file)"
      alt=""
      class="absolute h-auto drop-shadow-[0_3px_3px_rgba(0,0,0,.4)]"
      :style="{
        left: `${p.left}%`,
        top: `${p.top}%`,
        width: `${p.width}%`,
        transform: `rotate(${p.turn}deg)`,
      }"
      draggable="false"
    />
  </div>
</template>
