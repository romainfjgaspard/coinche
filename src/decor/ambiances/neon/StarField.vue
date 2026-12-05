<script setup lang="ts">
/**
 * The attract screen under the Arcade's glass (docs/DECOR.md): dim pixel stars scrolling
 * down very slowly, never bright behind the cards. Two copies of the same field, one over
 * the other, so that the scroll loops without a jump. Still without motion
 * (`prefers-reduced-motion`).
 */
import { starField } from '../../arcade'

defineProps<{ pixel: number }>()

const STARS = starField(46)
</script>

<template>
  <div class="absolute inset-0 overflow-hidden" aria-hidden="true">
    <div class="arcade-stars absolute inset-x-0 top-[-100%] h-[200%]">
      <template v-for="copy in [0, 1]" :key="copy">
        <span
          v-for="(s, i) in STARS"
          :key="`${copy}-${i}`"
          class="absolute bg-white"
          :style="{
            left: `${(s.x * 100).toFixed(2)}%`,
            top: `${((copy + s.y) * 50).toFixed(2)}%`,
            width: `${s.size * pixel}px`,
            height: `${s.size * pixel}px`,
            opacity: s.size > 1 ? 0.5 : 0.3,
          }"
        ></span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.arcade-stars {
  animation: arcade-stars 140s linear infinite;
}
@keyframes arcade-stars {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(50%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .arcade-stars {
    animation: none;
  }
}
</style>
