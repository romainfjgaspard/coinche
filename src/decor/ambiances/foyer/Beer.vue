<script setup lang="ts">
/**
 * A demi on its coaster, seen from the side: the beer at its level (0 to 1), its head of
 * foam. The level goes down between two deals, slowly; without motion
 * (`prefers-reduced-motion`), at once.
 */
import { computed, useId } from 'vue'

const props = defineProps<{ level: number; size: number }>()

/** The inside of the glass, from its rim (y 9) to its bottom (y 56). */
const TOP = 9
const BOTTOM = 56
const drop = computed(() => (1 - props.level) * (BOTTOM - TOP))
const id = useId()
</script>

<template>
  <svg
    :width="size"
    :height="size * 1.6"
    viewBox="0 0 40 64"
    class="block overflow-visible drop-shadow-[0_3px_3px_rgba(0,0,0,.5)]"
    aria-hidden="true"
  >
    <defs>
      <clipPath :id="`${id}-inside`">
        <path d="M8.6 9 L31.4 9 L29.6 55.4 Q20 57.6 10.4 55.4 Z" />
      </clipPath>
      <linearGradient :id="`${id}-beer`" x1="0" x2="1">
        <stop offset="0" stop-color="#c7781a" />
        <stop offset="0.45" stop-color="#f2b33d" />
        <stop offset="1" stop-color="#b86a12" />
      </linearGradient>
    </defs>
    <!-- The coaster -->
    <ellipse cx="20" cy="58.5" rx="19.5" ry="5.2" fill="#e8d9b8" />
    <ellipse cx="20" cy="58.5" rx="16" ry="4" fill="none" stroke="#a3262b" stroke-width="1.6" />
    <!-- The beer and its foam, lowered to its level -->
    <g :clip-path="`url(#${id}-inside)`">
      <g class="beer-level" :style="{ transform: `translateY(${drop}px)` }">
        <rect x="0" :y="TOP" width="40" :height="BOTTOM - TOP + 2" :fill="`url(#${id}-beer)`" />
        <circle cx="15" cy="30" r="0.9" fill="#fff3c4" opacity="0.7" />
        <circle cx="23" cy="40" r="0.8" fill="#fff3c4" opacity="0.6" />
        <circle cx="19" cy="49" r="0.7" fill="#fff3c4" opacity="0.6" />
        <rect v-if="level > 0.12" x="0" :y="TOP - 1" width="40" height="5.5" fill="#fbf4e2" />
        <path
          v-if="level > 0.12"
          :d="`M8 ${TOP + 4.5} q3 2 6 0 q3 2 6 0 q3 2 6 0 q3 2 6 0 q3 2 6 0`"
          fill="#fbf4e2"
        />
      </g>
    </g>
    <!-- The glass -->
    <path
      d="M7 6 L33 6 L30.6 56 Q20 59 9.4 56 Z"
      fill="rgba(255,255,255,.08)"
      stroke="rgba(255,250,235,.75)"
      stroke-width="1.3"
      stroke-linejoin="round"
    />
    <path d="M11 11 L12.4 51" stroke="rgba(255,255,255,.38)" stroke-width="1.6" stroke-linecap="round" />
  </svg>
</template>

<style scoped>
.beer-level {
  transition: transform 1.4s ease-in-out;
}
@media (prefers-reduced-motion: reduce) {
  .beer-level {
    transition: none;
  }
}
</style>
