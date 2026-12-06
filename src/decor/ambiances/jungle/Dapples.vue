<script setup lang="ts">
/**
 * The sunlight coming through the leaves onto the cloth (docs/DECOR.md): soft spots of
 * warm light (`dappleSpots`), drifting very slowly, under the cards like everything on the
 * table. While the shower falls, the sun goes and the cloth darkens a little; it comes back
 * after. Without motion (`prefers-reduced-motion`), the spots stay where they are.
 */
import { computed } from 'vue'
import { dappleSpots } from '../../jungle'

const props = defineProps<{ raining: boolean; strength: number }>()

const SPOTS = dappleSpots(14)
const light = computed(() =>
  SPOTS.map(
    (s) =>
      `radial-gradient(circle ${Math.round(s.size * 100)}vmax at ${(s.x * 100).toFixed(1)}% ${(s.y * 100).toFixed(1)}%, rgba(255,238,180,${(0.4 * props.strength).toFixed(3)}), rgba(255,238,180,0) 70%)`,
  ).join(','),
)
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
    <div
      class="dapples absolute -inset-[6%] mix-blend-screen transition-opacity duration-[4000ms]"
      :style="{ backgroundImage: light, opacity: raining ? 0 : 1 }"
    ></div>
    <div
      class="absolute inset-0 bg-[#0c2430] transition-opacity duration-[4000ms]"
      :style="{ opacity: raining ? 0.2 : 0 }"
    ></div>
  </div>
</template>

<style scoped>
.dapples {
  animation: dapples-drift 46s ease-in-out infinite alternate;
}
@keyframes dapples-drift {
  from {
    transform: translate(-2.5%, -1.5%);
  }
  to {
    transform: translate(2.5%, 1.8%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .dapples {
    animation: none;
  }
}
</style>
