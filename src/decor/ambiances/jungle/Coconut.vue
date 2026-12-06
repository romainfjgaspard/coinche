<script setup lang="ts">
/**
 * A coconut seen from above, its straw standing in it (docs/DECOR.md): a picture of the
 * shell (`pictures.ts`), its hollow and the milk in it drawn by the app, the milk's surface
 * narrower as it goes down (`milkSurface`), edged with a light meniscus. Its level goes down between two deals, slowly (`sip`); it is
 * emptied at once by the taker who falls (`downed`); a fresh one is brought to a loser at
 * the end of the game (`fresh`). When the coinche strikes the table, it hops; twice at a
 * surcoinche. Without motion (`prefers-reduced-motion`), the level changes at once and
 * nothing hops.
 *
 * Its box is square, `size` wide: the shell in its bottom left part, the straw leaning out
 * towards the top right.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { type Serve, milkSurface } from '../../jungle'
import { JUNGLE_PICTURES, asset } from '../../pictures'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'

const props = withDefaults(
  defineProps<{ level: number; size: number; pour?: Serve; strike?: Strike | null; delay?: number }>(),
  { pour: 'sip', strike: null, delay: 0 },
)

const id = useId()
/** The shell, its diameter in fractions of the box; the bowl inside its ring of flesh. */
const SHELL = 0.89
const BOWL = 0.6
const shell = asset(JUNGLE_PICTURES.coconut)
const straw = asset(JUNGLE_PICTURES.straw)

/** How the milk goes down: slowly sipped, or downed in one go. */
const PACES: Record<Serve, string> = {
  sip: '1.4s ease-in-out',
  downed: '.6s cubic-bezier(.55,0,.85,.45)',
  fresh: '0s',
}
const milk = computed(() => milkSurface(props.level))
/** The milk's surface on the 100 × 100 drawing of the shell, centred on the bowl. */
const milkRadius = computed(() => (50 * BOWL * milk.value.radius).toFixed(2))
const milkStyle = computed(() => ({ transition: `r ${PACES[props.pour]}, opacity ${PACES[props.pour]}` }))
/** Deeper in the bowl, the milk lies in the shade of its rim. */
const shade = computed(() => (0.38 * milk.value.depth).toFixed(3))

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const body = ref<HTMLElement | null>(null)
const running: Animation[] = []

watch(
  () => props.strike,
  (strike) => {
    if (!strike || reduced() || !body.value) return
    const strong = strike.kind === 'surcoinche'
    for (const ms of impactsOf(strike.kind))
      running.push(
        body.value.animate(
          [
            { transform: 'translateY(0) rotate(0)' },
            { transform: `translateY(${strong ? -14 : -9}%) rotate(${strong ? -8 : -5}deg)`, offset: 0.3 },
            { transform: 'translateY(0) rotate(2deg)', offset: 0.62 },
            { transform: 'translateY(-2%) rotate(0)', offset: 0.8 },
            { transform: 'translateY(0) rotate(0)' },
          ],
          { duration: strong ? 560 : 480, delay: ms + props.delay, easing: 'ease-out', id: 'strike-react' },
        ),
      )
  },
)
/** A fresh coconut arrives: it is put down on the table. */
watch(
  () => props.pour,
  (pour) => {
    if (pour !== 'fresh' || reduced() || !body.value) return
    running.push(
      body.value.animate(
        [
          { opacity: 0, transform: 'translateY(-30%) scale(1.12)' },
          { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.7 },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        { duration: 900, delay: 700 + props.delay, easing: 'ease-out', fill: 'backwards' },
      ),
    )
  },
)
onBeforeUnmount(() => running.forEach((a) => a.cancel()))
</script>

<template>
  <div class="relative" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <div ref="body" class="absolute inset-0 origin-[45%_60%]">
      <!-- The shell, its milk, then the straw over them -->
      <div
        class="absolute bottom-0 left-0 drop-shadow-[0_3px_3px_rgba(0,0,0,.45)]"
        :style="{ width: `${SHELL * 100}%`, height: `${SHELL * 100}%` }"
      >
        <img :src="shell" alt="" class="absolute inset-0 size-full" draggable="false" />
        <svg class="absolute inset-0 size-full" viewBox="0 0 100 100">
          <defs>
            <!-- The hollow of the shell, its far side in the shade, under the milk -->
            <radialGradient :id="`${id}-hollow`" cx="56%" cy="60%" r="58%">
              <stop offset="0" stop-color="#d9c29b" />
              <stop offset=".7" stop-color="#a98657" />
              <stop offset="1" stop-color="#6e4f2a" />
            </radialGradient>
            <radialGradient :id="`${id}-milk`" cx="44%" cy="40%" r="62%">
              <stop offset="0" stop-color="#fffdf6" />
              <stop offset=".72" stop-color="#f1ecdf" />
              <stop offset="1" stop-color="#d8d0bd" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" :r="50 * BOWL" :fill="`url(#${id}-hollow)`" />
          <circle
            class="coconut-milk"
            cx="50"
            cy="50"
            :r="milkRadius"
            :fill="`url(#${id}-milk)`"
            stroke="#fffdf7"
            stroke-width="1.2"
            :opacity="level > 0 ? 1 : 0"
            :style="milkStyle"
          />
          <circle
            class="coconut-milk"
            cx="50"
            cy="50"
            :r="milkRadius"
            fill="#3a2a14"
            :opacity="shade"
            :style="milkStyle"
          />
        </svg>
      </div>
      <img
        :src="straw"
        alt=""
        class="absolute drop-shadow-[0_2px_1px_rgba(0,0,0,.4)]"
        :style="{ width: '58%', height: '58%', left: `${SHELL * 50 - 2}%`, top: `${100 - SHELL * 50 - 56}%` }"
        draggable="false"
      />
    </div>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: reduce) {
  .coconut-milk {
    transition: none !important;
  }
}
</style>
