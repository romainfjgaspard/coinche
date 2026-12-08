<script setup lang="ts">
/**
 * An opened coconut seen in three quarters, its straw standing in it (docs/DECOR.md): a
 * picture of the shell (`pictures.ts`), its opening's hollow and the milk in it painted by
 * the app over the picture's own milk, then the straw, cut from the same picture, over
 * them. The milk's surface is narrower and lower as it goes down (`milkEllipse`), its near
 * side hidden by the rim, edged with a light meniscus. Its level goes down between two
 * deals, slowly (`sip`); it is emptied at once by the taker who falls (`downed`); a fresh
 * one is brought to a loser at the end of the game (`fresh`). When the coinche strikes
 * the table, it hops; twice at a surcoinche. Without motion (`prefers-reduced-motion`),
 * the level changes at once and nothing hops.
 *
 * Its box is square, `size` wide: the coconut in its middle, as high as the box.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { type Ellipse, type Serve, milkEllipse, milkSurface } from '../../jungle'
import { JUNGLE_PICTURES, asset } from '../../pictures'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'

const props = withDefaults(
  defineProps<{ level: number; size: number; pour?: Serve; strike?: Strike | null; delay?: number }>(),
  { pour: 'sip', strike: null, delay: 0 },
)

const id = useId()
/** The picture of the coconut, cut to its outline, and the straw cut from it at the same size. */
const PICTURE = { w: 692, h: 906 } as const
/** The opening, in the picture's pixels: the milk's surface brimming, inside its ring of flesh. */
const OPENING: Ellipse = { cx: 342, cy: 361, rx: 182, ry: 70 }
const shell = asset(JUNGLE_PICTURES.coconut)
/** The coconut as high as the box, in its middle. */
const width = computed(() => (props.size * PICTURE.w) / PICTURE.h)
const straw = asset(JUNGLE_PICTURES.straw)

/** How the milk goes down: slowly sipped, or downed in one go. */
const PACES: Record<Serve, string> = {
  sip: '1.4s ease-in-out',
  downed: '.6s cubic-bezier(.55,0,.85,.45)',
  fresh: '0s',
}
const milk = computed(() => milkEllipse(props.level, OPENING))
const milkStyle = computed(() => ({
  transition: ['cy', 'rx', 'ry', 'opacity'].map((p) => `${p} ${PACES[props.pour]}`).join(', '),
}))
/** Deeper in the coconut, the milk lies in the shade of its rim. */
const shade = computed(() => (0.38 * milkSurface(props.level).depth).toFixed(3))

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
    <div
      ref="body"
      class="absolute inset-y-0 origin-[50%_70%] drop-shadow-[0_3px_3px_rgba(0,0,0,.45)]"
      :style="{ width: `${width}px`, left: `${(size - width) / 2}px` }"
    >
      <!-- The shell, the hollow and the milk painted in its opening, then the straw over them -->
      <img :src="shell" alt="" class="absolute inset-0 size-full" draggable="false" />
      <svg class="absolute inset-0 size-full" :viewBox="`0 0 ${PICTURE.w} ${PICTURE.h}`">
        <defs>
          <clipPath :id="`${id}-opening`">
            <ellipse :cx="OPENING.cx" :cy="OPENING.cy" :rx="OPENING.rx" :ry="OPENING.ry" />
          </clipPath>
          <!-- The flesh inside the shell, its far side in the light, its near side in the shade -->
          <linearGradient :id="`${id}-hollow`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f3e7cf" />
            <stop offset=".55" stop-color="#dcc6a0" />
            <stop offset="1" stop-color="#a8865a" />
          </linearGradient>
          <radialGradient :id="`${id}-milk`" cx="42%" cy="38%" r="70%">
            <stop offset="0" stop-color="#f3f1ec" />
            <stop offset=".7" stop-color="#e2dfd8" />
            <stop offset="1" stop-color="#c9c4b8" />
          </radialGradient>
        </defs>
        <g :clip-path="`url(#${id}-opening)`">
          <ellipse
            :cx="OPENING.cx"
            :cy="OPENING.cy"
            :rx="OPENING.rx"
            :ry="OPENING.ry"
            :fill="`url(#${id}-hollow)`"
          />
          <ellipse
            class="coconut-milk"
            :cx="milk.cx"
            :cy="milk.cy"
            :rx="milk.rx"
            :ry="milk.ry"
            :fill="`url(#${id}-milk)`"
            stroke="#fffdf7"
            stroke-width="4"
            :opacity="level > 0 ? 1 : 0"
            :style="milkStyle"
          />
          <ellipse
            class="coconut-milk"
            :cx="milk.cx"
            :cy="milk.cy"
            :rx="milk.rx"
            :ry="milk.ry"
            fill="#3a2a14"
            :opacity="shade"
            :style="milkStyle"
          />
        </g>
      </svg>
      <img :src="straw" alt="" class="absolute inset-0 size-full" draggable="false" />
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
