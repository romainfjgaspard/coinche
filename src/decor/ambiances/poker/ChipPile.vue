<script setup lang="ts">
/**
 * A pile of casino chips, seen from the table's height, the first chip at the bottom. Each
 * chip is the picture of its value (`pictures.ts`), laid a chip's thickness above the one
 * under it.
 */
import { computed } from 'vue'
import type { ChipValue } from '../../poker'
import { CHIP_PICTURES, asset } from '../../pictures'

const props = defineProps<{ chips: readonly ChipValue[]; size: number }>()

/**
 * On its 1024 × 1024 picture, the chip is 820 wide from x 102, its face's ellipse centred
 * at y 479.5, 250.1 high, its edge 65 thick. Scaled to 100 wide.
 */
const S = 100 / 820
const RY = 250.1 * S
const T = 65 * S

const height = computed(() => 2 * RY + Math.max(1, props.chips.length) * T)
const chips = computed(() =>
  props.chips.map((value, i) => ({
    cy: height.value - RY - T * (i + 1),
    picture: asset(CHIP_PICTURES[value]),
  })),
)
</script>

<template>
  <svg
    :width="size"
    :height="(size * height) / 100"
    :viewBox="`0 0 100 ${height}`"
    class="block overflow-visible drop-shadow-[0_2px_2px_rgba(0,0,0,.45)]"
    aria-hidden="true"
  >
    <image
      v-for="(c, i) in chips"
      :key="i"
      data-chip
      :href="c.picture"
      :x="-102 * S"
      :y="c.cy - 479.5 * S"
      :width="1024 * S"
      :height="1024 * S"
    />
  </svg>
</template>
