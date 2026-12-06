<script setup lang="ts">
/**
 * The shower's drops landing on the bamboo rail (docs/DECOR.md): small splashes along its
 * four sides, `rim` pixels thick, `inset` pixels in from the layer's edge (outside it on
 * the PC, whose rail runs around the felt). Drawn under the cards, so that no drop ever
 * lands on one. Without motion (`prefers-reduced-motion`), none falls.
 */
import { computed } from 'vue'
import { rainDrops } from '../../jungle'

const props = defineProps<{ rim: number; inset: number }>()

const DROPS = rainDrops(64)
const px = (n: number) => `${Math.round(n * 10) / 10}px`
/** The four sides of the rail, each with its share of the drops. */
const sides = computed(() => {
  const r = px(props.rim)
  const o = px(props.inset)
  return [
    { style: { left: o, right: o, top: o, height: r }, drops: DROPS.slice(0, 22), along: 'left' },
    { style: { left: o, right: o, bottom: o, height: r }, drops: DROPS.slice(22, 44), along: 'left' },
    { style: { top: o, bottom: o, left: o, width: r }, drops: DROPS.slice(44, 54), along: 'top' },
    { style: { top: o, bottom: o, right: o, width: r }, drops: DROPS.slice(54), along: 'top' },
  ] as const
})
</script>

<template>
  <div class="rail-rain pointer-events-none absolute inset-0" aria-hidden="true">
    <div v-for="(side, i) in sides" :key="i" class="absolute" :style="side.style">
      <span
        v-for="(d, k) in side.drops"
        :key="k"
        class="absolute top-1/2 left-1/2 size-[9px] rounded-full border-[1.5px] border-white/85 opacity-0"
        :style="{
          [side.along]: `${(d.x * 100).toFixed(1)}%`,
          animationDelay: `${d.delay * 1.7}ms`,
          animationDuration: `${d.duration * 1.6}ms`,
        }"
      ></span>
    </div>
  </div>
</template>

<style scoped>
.rail-rain span {
  animation: rail-splash 1200ms ease-out infinite;
}
@keyframes rail-splash {
  0% {
    opacity: 0.9;
    transform: translate(-50%, -50%) scale(0.3);
  }
  70% {
    opacity: 0.4;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1.6);
  }
}
@media (prefers-reduced-motion: reduce) {
  .rail-rain {
    display: none;
  }
}
</style>
