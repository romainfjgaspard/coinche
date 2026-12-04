<script setup lang="ts">
/**
 * A demi on its coaster, seen from the side: the beer at its level (0 to 1), its head of
 * foam. The glass is a picture retouched with ChatGPT (`pictures.ts`): the full glass laid
 * over the empty one, cut at the level, its head moved down onto the beer and narrowed to
 * the glass; without the pictures, the glass is drawn. The level goes down between two deals, slowly (`sip`); it is downed at once by the
 * taker who falls (`downed`), and poured full for a winner of the game (`round`), its foam
 * running over the rim. When the coinche strikes the table, the beer sloshes and its foam
 * runs over; twice at a surcoinche. Without motion (`prefers-reduced-motion`), the level
 * changes at once and nothing runs over.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import type { Pour } from '../../foyer'
import { FOAM_END, FOYER_PICTURES, asset, beerCut } from '../../pictures'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'

const props = withDefaults(
  defineProps<{ level: number; size: number; pour?: Pour; strike?: Strike | null; delay?: number }>(),
  { pour: 'sip', strike: null, delay: 0 },
)

/** The inside of the glass, from its rim (y 9) to its bottom (y 56). */
const TOP = 9
const BOTTOM = 56
const drop = computed(() => (1 - props.level) * (BOTTOM - TOP))
const id = useId()
/** How the level moves: slowly sipped, downed in one go, or poured. */
const POURS: Record<Pour, string> = {
  sip: 'transform 1.4s ease-in-out',
  downed: 'transform .55s cubic-bezier(.55,0,.85,.45)',
  round: 'transform 1.2s ease-out',
}

/** The pictured glass: its box on the 40 × 64 drawing, standing on the coaster. */
const pictured = !!(FOYER_PICTURES.beerFull && FOYER_PICTURES.beerEmpty)
const GLASS = { x: 6, y: 9, w: 28, h: 51 }
const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(3)}%`
const glassBox = {
  left: pct(GLASS.x, 40),
  top: pct(GLASS.y, 64),
  width: pct(GLASS.w, 40),
  height: pct(GLASS.h, 64),
}
const full = asset(FOYER_PICTURES.beerFull)
const empty = asset(FOYER_PICTURES.beerEmpty)
const cut = computed(() => beerCut(props.level))
/** How the level moves, for the cut and the head alike. */
const pace = computed(() => POURS[props.pour].replace('transform ', ''))
const liquidStyle = computed(() => ({
  clipPath: `inset(${(cut.value.liquid * 100).toFixed(2)}% 0 0 0)`,
  transition: `clip-path ${pace.value}`,
}))
const foamStyle = computed(() => ({
  height: `${FOAM_END * 100}%`,
  transform: `translateY(${((cut.value.foamShift / FOAM_END) * 100).toFixed(2)}%) scale(${cut.value.foamScale.toFixed(4)}, ${cut.value.foamThickness.toFixed(4)})`,
  transformOrigin: '50% 100%',
  opacity: cut.value.foam ? 1 : 0,
  transition: `transform ${pace.value}, opacity ${pace.value}`,
}))

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const slosh = ref<SVGGElement | HTMLElement | null>(null)
const spill = ref<SVGGElement | null>(null)
const running: Animation[] = []

/** The foam rising over the rim and running down the glass, then gone. */
function runOver(delay: number, strong: boolean): void {
  if (!spill.value) return
  running.push(
    spill.value.animate(
      [
        { opacity: 0, transform: 'translateY(5px) scaleY(.4)' },
        { opacity: 1, transform: `translateY(0) scaleY(${strong ? 1.25 : 1})`, offset: 0.18 },
        {
          opacity: 1,
          transform: `translateY(${strong ? 7 : 5}px) scaleY(${strong ? 1.25 : 1})`,
          offset: 0.7,
        },
        { opacity: 0, transform: `translateY(${strong ? 10 : 8}px) scaleY(1)` },
      ],
      { duration: strong ? 900 : 760, delay, easing: 'ease-out', fill: 'backwards', id: 'strike-react' },
    ),
  )
}

watch(
  () => props.strike,
  (strike) => {
    if (!strike || reduced()) return
    const strong = strike.kind === 'surcoinche'
    for (const ms of impactsOf(strike.kind)) {
      const delay = ms + props.delay
      if (slosh.value) {
        const tilt = strong ? 7 : 5
        running.push(
          slosh.value.animate(
            [
              { transform: 'rotate(0)' },
              { transform: `translateY(-2px) rotate(${-tilt}deg)`, offset: 0.2 },
              { transform: `rotate(${tilt * 0.6}deg)`, offset: 0.5 },
              { transform: `rotate(${-tilt * 0.25}deg)`, offset: 0.78 },
              { transform: 'rotate(0)' },
            ],
            { duration: 620, delay, easing: 'ease-out', id: 'strike-react' },
          ),
        )
      }
      runOver(delay + 40, strong)
    }
  },
)
/** The round: once the glass is full, its head runs over. */
watch(
  () => props.pour,
  (pour) => {
    if (pour === 'round' && !reduced()) runOver(1050 + props.delay, false)
  },
)
onBeforeUnmount(() => running.forEach((a) => a.cancel()))
</script>

<template>
  <div
    v-if="pictured"
    class="relative drop-shadow-[0_3px_3px_rgba(0,0,0,.45)]"
    :style="{ width: `${size}px`, height: `${size * 1.6}px` }"
    aria-hidden="true"
  >
    <!-- The coaster, drawn -->
    <svg class="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 40 64">
      <ellipse cx="20" cy="58.5" rx="19.5" ry="5.2" fill="#e8d9b8" />
      <ellipse cx="20" cy="58.5" rx="16" ry="4" fill="none" stroke="#a3262b" stroke-width="1.6" />
    </svg>
    <div ref="slosh" class="glass absolute" :style="glassBox">
      <img :src="empty" alt="" class="absolute inset-0 h-full w-full" draggable="false" />
      <img
        :src="full"
        alt=""
        class="beer-level absolute inset-0 h-full w-full"
        :style="liquidStyle"
        draggable="false"
      />
      <!-- The head of foam, moved down onto the beer -->
      <div class="beer-level absolute inset-x-0 top-0 overflow-hidden" :style="foamStyle">
        <img
          :src="full"
          alt=""
          class="absolute inset-x-0 top-0 w-full"
          :style="{ height: `${100 / FOAM_END}%` }"
          draggable="false"
        />
      </div>
    </div>
    <!-- The foam running over the rim and down the glass, shown only while it runs -->
    <svg class="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 40 64">
      <g transform="translate(0 3.5)">
        <g ref="spill" class="spill" fill="#fbf4e2" opacity="0">
          <path d="M6 7.5 q2 -6 7 -3.5 q3 -5 8 -1.5 q4 -4 8 0 q4 -2 5 4 q-14 2.5 -28 1 Z" />
          <path d="M6.6 7 q-1.6 7 -.4 13 q1.4 2.4 2.4 -.6 q0 -6 .6 -12 Z" />
          <path d="M32.8 7 q1.8 5 .9 10 q-1.2 2.2 -2.2 -.4 q-.2 -5 -.6 -9.4 Z" />
        </g>
      </g>
    </svg>
  </div>
  <svg
    v-else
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
      <g ref="slosh" class="slosh">
        <g class="beer-level" :style="{ transform: `translateY(${drop}px)`, transition: POURS[pour] }">
          <rect x="-6" :y="TOP" width="52" :height="BOTTOM - TOP + 2" :fill="`url(#${id}-beer)`" />
          <circle cx="15" cy="30" r="0.9" fill="#fff3c4" opacity="0.7" />
          <circle cx="23" cy="40" r="0.8" fill="#fff3c4" opacity="0.6" />
          <circle cx="19" cy="49" r="0.7" fill="#fff3c4" opacity="0.6" />
          <rect v-if="level > 0.12" x="-6" :y="TOP - 1" width="52" height="5.5" fill="#fbf4e2" />
          <path
            v-if="level > 0.12"
            :d="`M8 ${TOP + 4.5} q3 2 6 0 q3 2 6 0 q3 2 6 0 q3 2 6 0 q3 2 6 0`"
            fill="#fbf4e2"
          />
        </g>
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
    <!-- The foam running over the rim and down the glass, shown only while it runs -->
    <g ref="spill" class="spill" fill="#fbf4e2" opacity="0">
      <path d="M6 7.5 q2 -6 7 -3.5 q3 -5 8 -1.5 q4 -4 8 0 q4 -2 5 4 q-14 2.5 -28 1 Z" />
      <path d="M6.6 7 q-1.6 7 -.4 13 q1.4 2.4 2.4 -.6 q0 -6 .6 -12 Z" />
      <path d="M32.8 7 q1.8 5 .9 10 q-1.2 2.2 -2.2 -.4 q-.2 -5 -.6 -9.4 Z" />
    </g>
  </svg>
</template>

<style scoped>
.slosh {
  transform-box: view-box;
  transform-origin: 20px 56px;
}
.spill {
  transform-box: view-box;
  transform-origin: 20px 6px;
}
.glass {
  transform-origin: 50% 100%;
}
@media (prefers-reduced-motion: reduce) {
  .beer-level {
    transition: none !important;
  }
}
</style>
