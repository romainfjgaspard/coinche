<script setup lang="ts">
/**
 * A coin slot of the Arcade (docs/DECOR.md, A6), in front of a player: the plate and its
 * glowing slot, beside it a gold coin seen from the front, marked with a C, which turns
 * now and then, and under them the credits left ("×07"). When a deal starts under the
 * eyes of the player, a coin turns, falls into the slot, and the count goes down by one
 * as it lands. At the end of the game, sparks rise over a winner's slot. Every move goes
 * by whole pixels of the grid. Without motion (`prefers-reduced-motion`), the coin never
 * turns nor falls, the count changes at once, the sparks stand still.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { coinText, pixelPath } from '../../arcade'
import { COIN_FACE, COIN_TURN, SLOT, slotLayout } from '../../arcadeArt'
import { pixelText, spriteSize } from '../../pixels'
import PixelArt from './PixelArt.vue'

const props = withDefaults(
  defineProps<{
    coins: number
    pixel: number
    /** Where in its turn the coin starts, so that the coins of the table never turn together. */
    phase?: number
    sparks?: boolean
  }>(),
  { phase: 0, sparks: false },
)

/** The count shown: the credits, until a falling coin has landed. */
const shown = ref(props.coins)
const layout = computed(() => slotLayout(coinText(Math.max(shown.value, props.coins))))
const at = (x: number, y: number) => ({ left: `${x * props.pixel}px`, top: `${y * props.pixel}px` })
const COIN = spriteSize(COIN_FACE)

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const falling = ref<HTMLElement | null>(null)
const dropping = ref(false)
const moves: Animation[] = []
let landing: ReturnType<typeof setTimeout> | undefined

/** The coin's fall: up, over the slot, down into it; it turns all the way. */
const DROP_MS = 1100
watch(
  () => props.coins,
  (now, before) => {
    clearTimeout(landing)
    for (const a of moves.splice(0)) a.cancel()
    if (now >= before || reduced()) {
      shown.value = now
      dropping.value = false
      return
    }
    dropping.value = true
    requestAnimationFrame(() => {
      const el = falling.value
      if (!el) return
      const l = layout.value
      const dx = l.slot.x + Math.floor((spriteSize(SLOT).w - COIN.w) / 2) - l.coin.x
      const dy = l.slot.y + 2 - l.coin.y
      moves.push(
        el.animate(
          pixelPath(
            [
              [0, 0],
              [0, -8],
              [dx, -8],
              [dx, dy],
            ],
            props.pixel,
          ),
          { duration: DROP_MS, easing: 'linear', fill: 'forwards' },
        ),
      )
    })
    landing = setTimeout(() => {
      dropping.value = false
      shown.value = now
    }, DROP_MS)
  },
)
onBeforeUnmount(() => {
  clearTimeout(landing)
  for (const a of moves) a.cancel()
})

/** The sparks of a winner: pixels rising over the slot, each on its own beat. */
const SPARKS = [
  { x: 1, delay: 0 },
  { x: 5, delay: 380 },
  { x: 9, delay: 760 },
  { x: 3, delay: 1140 },
  { x: 12, delay: 1520 },
]
</script>

<template>
  <div class="relative" :style="{ width: `${layout.w * pixel}px`, height: `${layout.h * pixel}px` }">
    <PixelArt class="absolute" :style="at(layout.slot.x, layout.slot.y)" :sprite="SLOT" :pixel="pixel" />
    <!-- The coin of the slot, turning now and then: four frames, one shown at a time -->
    <div class="absolute" :style="at(layout.coin.x, layout.coin.y)">
      <PixelArt
        v-for="(frame, i) in COIN_TURN"
        :key="i"
        :class="['arcade-coin', `arcade-coin-${i}`, i ? 'absolute inset-0' : '']"
        :style="{ animationDelay: `${-Math.round(phase * 9000)}ms` }"
        :sprite="frame"
        :pixel="pixel"
      />
    </div>
    <!-- The coin that falls into the slot when a deal starts -->
    <div v-if="dropping" ref="falling" class="absolute" :style="at(layout.coin.x, layout.coin.y)">
      <PixelArt
        v-for="(frame, i) in COIN_TURN"
        :key="i"
        :class="['arcade-drop', `arcade-drop-${i}`, i ? 'absolute inset-0' : '']"
        :sprite="frame"
        :pixel="pixel"
      />
    </div>
    <PixelArt
      class="absolute"
      :style="at(layout.text.x, layout.text.y)"
      :sprite="pixelText(coinText(shown), 'y')"
      :pixel="pixel"
    />
    <template v-if="sparks">
      <span
        v-for="(s, i) in SPARKS"
        :key="i"
        class="arcade-spark absolute bg-[#ffd23f]"
        :style="{
          left: `${s.x * pixel}px`,
          top: `${2 * pixel}px`,
          width: `${pixel}px`,
          height: `${pixel}px`,
          animationDelay: `${s.delay}ms`,
          '--rise': `${-12 * pixel}px`,
        }"
      ></span>
    </template>
  </div>
</template>

<style scoped>
/* A turn now and then: the face most of the time, two quick turns at the start of each round. */
.arcade-coin {
  animation: 9s step-end infinite;
}
.arcade-coin-0 {
  animation-name: arcade-coin-face;
}
.arcade-coin-1 {
  opacity: 0;
  animation-name: arcade-coin-1;
}
.arcade-coin-2 {
  opacity: 0;
  animation-name: arcade-coin-2;
}
.arcade-coin-3 {
  opacity: 0;
  animation-name: arcade-coin-3;
}
@keyframes arcade-coin-face {
  0% {
    opacity: 1;
  }
  1% {
    opacity: 0;
  }
  4% {
    opacity: 1;
  }
  5% {
    opacity: 0;
  }
  8% {
    opacity: 1;
  }
}
@keyframes arcade-coin-1 {
  0% {
    opacity: 0;
  }
  1% {
    opacity: 1;
  }
  2% {
    opacity: 0;
  }
  5% {
    opacity: 1;
  }
  6% {
    opacity: 0;
  }
}
@keyframes arcade-coin-2 {
  0% {
    opacity: 0;
  }
  2% {
    opacity: 1;
  }
  3% {
    opacity: 0;
  }
  6% {
    opacity: 1;
  }
  7% {
    opacity: 0;
  }
}
@keyframes arcade-coin-3 {
  0% {
    opacity: 0;
  }
  3% {
    opacity: 1;
  }
  4% {
    opacity: 0;
  }
  7% {
    opacity: 1;
  }
  8% {
    opacity: 0;
  }
}
/* The falling coin turns all along its fall. */
.arcade-drop {
  animation: 0.36s step-end infinite;
}
.arcade-drop-0 {
  animation-name: arcade-drop-0;
}
.arcade-drop-1 {
  opacity: 0;
  animation-name: arcade-drop-1;
}
.arcade-drop-2 {
  opacity: 0;
  animation-name: arcade-drop-2;
}
.arcade-drop-3 {
  opacity: 0;
  animation-name: arcade-drop-3;
}
@keyframes arcade-drop-0 {
  0% {
    opacity: 1;
  }
  25% {
    opacity: 0;
  }
}
@keyframes arcade-drop-1 {
  0%,
  50% {
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
}
@keyframes arcade-drop-2 {
  0%,
  75% {
    opacity: 0;
  }
  50% {
    opacity: 1;
  }
}
@keyframes arcade-drop-3 {
  0% {
    opacity: 0;
  }
  75% {
    opacity: 1;
  }
}
.arcade-spark {
  opacity: 0;
  animation: arcade-spark 1.9s steps(12, end) infinite;
}
@keyframes arcade-spark {
  0% {
    opacity: 1;
    transform: translateY(0);
  }
  100% {
    opacity: 0;
    transform: translateY(var(--rise));
  }
}
@media (prefers-reduced-motion: reduce) {
  .arcade-coin,
  .arcade-drop {
    animation: none;
  }
  .arcade-spark {
    animation: none;
    opacity: 0.8;
  }
}
</style>
