<script setup lang="ts">
/**
 * A pile of casino chips, seen from the table's height: each chip a short cylinder in the
 * colour of its value, white spots along its edge. The first chip is at the bottom.
 */
import { computed } from 'vue'
import type { ChipValue } from '../../poker'

const props = defineProps<{ chips: readonly ChipValue[]; size: number }>()

/** Face and edge of each value: blue 10, red 50, black 100, purple 500. */
const COLORS: Record<ChipValue, { face: string; edge: string; spot: string }> = {
  10: { face: '#2f62b0', edge: '#1d407a', spot: '#f3efe6' },
  50: { face: '#b82b31', edge: '#7f1b20', spot: '#f3efe6' },
  100: { face: '#26262b', edge: '#111114', spot: '#e6dcc2' },
  500: { face: '#6d40a2', edge: '#472a6c', spot: '#f3efe6' },
}

/** On a chip 100 wide: the ellipse of its face, and its thickness. */
const RX = 50
const RY = 19
const T = 11

const height = computed(() => 2 * RY + Math.max(1, props.chips.length) * T)
const chips = computed(() =>
  props.chips.map((value, i) => ({ value, cy: height.value - RY - T * (i + 1), ...COLORS[value] })),
)
/** The spots on the visible half of the edge, from left to right. */
const EDGE_SPOTS = [10, 30, 50, 70, 90]
</script>

<template>
  <svg
    :width="size"
    :height="(size * height) / 100"
    :viewBox="`0 0 100 ${height}`"
    class="block overflow-visible drop-shadow-[0_2px_2px_rgba(0,0,0,.45)]"
    aria-hidden="true"
  >
    <g v-for="(c, i) in chips" :key="i" data-chip>
      <!-- The edge: the lower half of the cylinder -->
      <path
        :d="`M0 ${c.cy} L0 ${c.cy + T} A${RX} ${RY} 0 0 0 100 ${c.cy + T} L100 ${c.cy} Z`"
        :fill="c.edge"
      />
      <rect
        v-for="x in EDGE_SPOTS"
        :key="x"
        :x="x - 4"
        :y="c.cy + 1 + RY * Math.sqrt(1 - ((x - RX) / RX) ** 2)"
        width="8"
        :height="T - 2"
        :fill="c.spot"
        opacity="0.9"
      />
      <!-- The face, its ring of spots and its inlay -->
      <ellipse cx="50" :cy="c.cy" :rx="RX" :ry="RY" :fill="c.face" />
      <ellipse
        cx="50"
        :cy="c.cy"
        rx="41"
        ry="15.5"
        fill="none"
        :stroke="c.spot"
        stroke-width="5"
        stroke-dasharray="10 9"
      />
      <ellipse cx="50" :cy="c.cy" rx="27" ry="10" :fill="c.edge" opacity="0.55" />
      <ellipse
        cx="50"
        :cy="c.cy"
        rx="27"
        ry="10"
        fill="none"
        :stroke="c.spot"
        stroke-width="1.5"
        opacity="0.7"
      />
    </g>
  </svg>
</template>
