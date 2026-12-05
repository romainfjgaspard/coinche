<script setup lang="ts">
/**
 * A pile of arcade coins in front of a player (docs/DECOR.md): one coin spent at every
 * deal, the pile lower by one; the coins are pixels, each two pixels over the one below.
 * At the end of the game, sparks rise over a winner's pile.
 */
import { computed } from 'vue'
import { COIN, ARCADE_INK } from '../../arcadeArt'
import { spriteRuns, spriteSize } from '../../pixels'

const props = withDefaults(defineProps<{ count: number; width: number; sparks?: boolean }>(), {
  sparks: false,
})

/** The pile's drawing: a coin's width, and its height for ten coins, so that it never grows. */
const COIN_SIZE = spriteSize(COIN)
const STEP = 2
const MOST = 10
const H = COIN_SIZE.h + (MOST - 1) * STEP
const scale = computed(() => props.width / COIN_SIZE.w)
const coins = computed(() =>
  Array.from({ length: Math.min(props.count, MOST) }, (_, i) => H - COIN_SIZE.h - i * STEP),
)
const runs = spriteRuns(COIN)
/** The sparks of a winner: little squares, each on its own beat. */
const SPARKS = [
  { x: 1, delay: 0 },
  { x: 4, delay: 380 },
  { x: 7, delay: 760 },
  { x: 2.5, delay: 1140 },
  { x: 5.5, delay: 1520 },
]
</script>

<template>
  <div
    class="relative"
    :style="{ width: `${width}px`, height: `${Math.round(H * scale)}px`, '--rise': `${Math.round(width)}px` }"
  >
    <svg
      class="absolute inset-0 block"
      :viewBox="`0 0 ${COIN_SIZE.w} ${H}`"
      width="100%"
      height="100%"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <g v-for="(y, i) in coins" :key="i" :transform="`translate(0 ${y})`">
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
        :style="{ left: `${(s.x / COIN_SIZE.w) * 100}%`, bottom: '60%', animationDelay: `${s.delay}ms` }"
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
