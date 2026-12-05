<script setup lang="ts">
/**
 * A pile of arcade coins in front of a player (docs/DECOR.md): one coin spent at every
 * deal, the pile lower by one; the tokens are pixels, the top one showing its face.
 * At the end of the game, sparks rise over a winner's pile.
 */
import { computed } from 'vue'
import { COIN, ARCADE_INK, coinPile } from '../../arcadeArt'
import { spriteRuns } from '../../pixels'

const props = withDefaults(defineProps<{ count: number; width: number; sparks?: boolean }>(), {
  sparks: false,
})

const pile = computed(() => coinPile(props.count))
const scale = computed(() => props.width / pile.value.w)
const runs = spriteRuns(COIN)
/** The sparks of a winner: little squares, each on its own beat. */
const SPARKS = [
  { x: 1.5, delay: 0 },
  { x: 5, delay: 380 },
  { x: 8.5, delay: 760 },
  { x: 3, delay: 1140 },
  { x: 7, delay: 1520 },
]
</script>

<template>
  <div
    class="relative"
    :style="{
      width: `${width}px`,
      height: `${Math.round(pile.h * scale)}px`,
      '--rise': `${Math.round(width)}px`,
    }"
  >
    <svg
      class="absolute inset-0 block"
      :viewBox="`0 0 ${pile.w} ${pile.h}`"
      width="100%"
      height="100%"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <g v-for="(y, i) in pile.tops" :key="i" :transform="`translate(0 ${y})`">
        <rect
          v-for="(r, k) in runs"
          :key="k"
          :x="r.x"
          :y="r.y"
          :width="r.w"
          height="1"
          :fill="ARCADE_INK[r.c as keyof typeof ARCADE_INK]"
        />
      </g>
    </svg>
    <template v-if="sparks">
      <span
        v-for="(s, i) in SPARKS"
        :key="i"
        class="arcade-spark absolute size-[3px] bg-[#ffd23f]"
        :style="{ left: `${(s.x / pile.w) * 100}%`, bottom: '60%', animationDelay: `${s.delay}ms` }"
      ></span>
    </template>
  </div>
</template>

<style scoped>
.arcade-spark {
  box-shadow: 0 0 4px #ffd23f;
  opacity: 0;
  animation: arcade-spark 1.9s steps(6) infinite;
}
@keyframes arcade-spark {
  0% {
    opacity: 1;
    transform: translateY(0);
  }
  100% {
    opacity: 0;
    transform: translateY(calc(-1 * var(--rise)));
  }
}
@media (prefers-reduced-motion: reduce) {
  .arcade-spark {
    animation: none;
    opacity: 0.8;
  }
}
</style>
