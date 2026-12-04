<script setup lang="ts">
/**
 * The ashtray, a thick glass one seen from above the table: a cigarette burning on its
 * rim, the butts of the evening in its bowl (`count`), a thin thread of smoke rising.
 * The smoke drifts slowly; without motion (`prefers-reduced-motion`), there is none.
 */
import { computed } from 'vue'
import { FOYER_PICTURES, asset } from '../../pictures'

const props = defineProps<{ count: number; size: number }>()

/**
 * The ashtray's picture (`pictures.ts`, two butts already in it), 100 × 73 on the drawing
 * from y -3: the butts land in its bowl, the burning cigarette lies in its right notch.
 */
const picture = asset(FOYER_PICTURES.ashtray)

/**
 * Where each butt lies in the bowl and how it is turned, in the order they land: fixed, the
 * same on every screen.
 */
const SPOTS: readonly [number, number, number][] = [
  [38, 40, -18],
  [58, 44, 22],
  [47, 33, 74],
  [32, 47, 140],
  [64, 36, -48],
  [52, 50, 8],
  [42, 44, 105],
  [60, 49, -150],
  [36, 36, 40],
  [55, 39, 160],
  [46, 52, -70],
  [66, 43, 95],
]
const butts = computed(() => SPOTS.slice(0, props.count))
</script>

<template>
  <svg
    :width="size"
    :height="size * 1.2"
    viewBox="0 -50 100 120"
    class="block overflow-visible"
    aria-hidden="true"
  >
    <!-- The pictured ashtray, under the butts of the evening and the burning cigarette -->
    <image :href="picture" x="0" y="-3" width="100" height="73" />
    <g transform="translate(17 2)">
      <!-- The smoke, from the burning tip -->
      <g class="smoke" fill="none" stroke-linecap="round">
        <path
          class="smoke-a"
          d="M84 22 C 80 10, 90 2, 85 -10 S 80 -28, 87 -40"
          stroke="rgba(235,232,225,.32)"
          stroke-width="3.2"
        />
        <path
          class="smoke-b"
          d="M84 22 C 88 12, 78 4, 83 -8 S 90 -24, 82 -44"
          stroke="rgba(235,232,225,.2)"
          stroke-width="2.2"
        />
      </g>
    </g>
    <!-- The butts -->
    <g
      v-for="([x, y, a], i) in butts"
      :key="i"
      :transform="`translate(${x} ${y - 11}) rotate(${a}) scale(1.25)`"
    >
      <rect x="-7" y="-2.1" width="9" height="4.2" rx="1" fill="#efe9dc" />
      <rect x="2" y="-2.1" width="5.5" height="4.2" rx="1" fill="#d58a3c" />
      <rect x="-8" y="-2.1" width="1.8" height="4.2" fill="#55504a" />
    </g>
    <!-- The cigarette burning on the rim -->
    <g transform="translate(82 28) rotate(-8)">
      <rect x="-2" y="-2.6" width="9" height="5.2" rx="1" fill="#d58a3c" />
      <rect x="7" y="-2.6" width="13" height="5.2" fill="#f2eee5" />
      <rect x="19" y="-2.6" width="2.6" height="5.2" fill="#8c8a86" />
      <circle cx="22.2" cy="0" r="1.8" fill="#ff7a2e" />
    </g>
  </svg>
</template>

<style scoped>
.smoke-a {
  animation: drift 7s ease-in-out infinite;
}
.smoke-b {
  animation: drift 9s ease-in-out infinite reverse;
}
@keyframes drift {
  0%,
  100% {
    transform: translate(0, 0) scaleX(1);
    opacity: 0.9;
  }
  50% {
    transform: translate(3px, -4px) scaleX(1.15);
    opacity: 0.55;
  }
}
@media (prefers-reduced-motion: reduce) {
  .smoke {
    display: none;
  }
}
</style>
