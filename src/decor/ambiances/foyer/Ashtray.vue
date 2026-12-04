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
 * The pictured ashtray (`pictures.ts`, two butts already in it), laid over the drawing's
 * place: its bowl lies 11 units higher than the drawn one, its butts a little larger, the
 * burning cigarette in its right notch.
 */
const picture = FOYER_PICTURES.ashtray ? asset(FOYER_PICTURES.ashtray) : null

/** Where each butt lies in the bowl, in the order they land: fixed, the same on every screen. */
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
    <image v-if="picture" :href="picture" x="0" y="-3" width="100" height="73" />
    <g :transform="picture ? 'translate(17 2)' : undefined">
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
    <template v-if="!picture">
      <!-- The glass, its shadow, its bowl -->
      <ellipse cx="51" cy="44" rx="47" ry="25" fill="rgba(0,0,0,.35)" />
      <ellipse
        cx="50"
        cy="40"
        rx="47"
        ry="25"
        fill="#7e9497"
        fill-opacity="0.72"
        stroke="#c9d8d9"
        stroke-opacity="0.7"
        stroke-width="1.6"
      />
      <ellipse cx="50" cy="42" rx="33" ry="16" fill="#2c2a27" stroke="#55615f" stroke-width="2" />
      <ellipse cx="50" cy="44" rx="25" ry="10" fill="#4a4743" opacity="0.6" />
      <!-- The notches of the rim -->
      <rect x="12" y="34" width="10" height="5" rx="2" fill="#3a4645" />
      <rect x="45" y="13.5" width="10" height="5" rx="2" fill="#3a4645" />
    </template>
    <!-- The butts -->
    <g
      v-for="([x, y, a], i) in butts"
      :key="i"
      :transform="`translate(${x} ${picture ? y - 11 : y}) rotate(${a})${picture ? ' scale(1.25)' : ''}`"
    >
      <rect x="-7" y="-2.1" width="9" height="4.2" rx="1" fill="#efe9dc" />
      <rect x="2" y="-2.1" width="5.5" height="4.2" rx="1" fill="#d58a3c" />
      <rect x="-8" y="-2.1" width="1.8" height="4.2" fill="#55504a" />
    </g>
    <!-- The cigarette burning on the rim -->
    <g :transform="picture ? 'translate(82 28) rotate(-8)' : 'translate(70 26) rotate(-12)'">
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
