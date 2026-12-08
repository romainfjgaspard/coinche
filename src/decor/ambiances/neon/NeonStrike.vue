<script setup lang="ts">
/**
 * The coinche striking the Arcade's table (docs/DECOR.md, A11), in place of the fist and
 * the stamp of the other ambiances (`CoincheStrike.vue`), drawn over the objects and under
 * the cards: the same fist brought onto the grid comes in from the side of the one who
 * struck in whole steps of pixels, pixel sparks fly from each blow, and a cabinet's banner
 * across the middle of the table blinks « COINCHE ! » (« SURCOINCHE ! »), then lights « ×2 COMBO »
 * (« ×4 COMBO »). The monsters jump on their own (`Monster.vue`). About a second, and
 * nothing waits for it: no click is caught, nothing is laid out again.
 *
 * Without motion (`prefers-reduced-motion`): no fist, no sparks, nothing blinks; the call
 * then the combo, held. Every movement is a Web Animation whose id starts with `strike`, so
 * that a capture can stop them all at the impact.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { arcadePixel } from '../../arcade'
import { bannerCenter, bannerSprite, bannerSteps, bannerTexts, onGrid, sparksOf } from '../../arcadeStrike'
import { STRIKE_FIST_PIXEL, asset } from '../../pictures'
import { spriteSize } from '../../pixels'
import { type Point, approachFrom, durationOf, fistImpact, impactsOf } from '../../strike'
import type { TableSpots } from '../../tableScene'
import type { Strike } from '../../../stores/strike'
import PixelArt from './PixelArt.vue'

const props = defineProps<{ strike: Strike; spots: TableSpots; shape: 'phone' | 'pc' }>()

const root = ref<HTMLElement | null>(null)
const fist = ref<HTMLElement | null>(null)
const sparkEls = ref<HTMLElement[]>([])
const label = ref<HTMLElement | null>(null)
const combo = ref<HTMLElement | null>(null)
const size = ref<{ w: number; h: number } | null>(null)
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const pixel = computed(() => arcadePixel(props.shape, props.shape === 'pc' ? props.spots.unit : 1))
const g = (n: number) => onGrid(n, pixel.value)
const px = (n: number) => `${n}px`

/** The fist's picture, in its own pixels (`scripts/pixel-fist.mjs`): its knuckles at its top. */
const FIST = { w: 32, h: 57 }
const fistPicture = asset(STRIKE_FIST_PIXEL)

const texts = computed(() => bannerTexts(props.strike.kind))
const labelSprite = computed(() => bannerSprite(texts.value.label, 'r'))
const comboSprite = computed(() => bannerSprite(texts.value.combo, 'y'))
/** The banner's box: the wider of its two words, in screen pixels. */
const bannerBox = computed(() => {
  const [a, b] = [spriteSize(labelSprite.value), spriteSize(comboSprite.value)]
  return { w: Math.max(a.w, b.w) * pixel.value, h: Math.max(a.h, b.h) * pixel.value }
})

const impact = computed<Point | null>(() => {
  if (!size.value) return null
  const p = fistImpact(props.spots, props.strike.seat, size.value, FIST.w * pixel.value * 0.45)
  return { x: g(p.x), y: g(p.y) }
})
const away = computed<Point>(() =>
  impact.value && size.value ? approachFrom(impact.value, size.value) : { x: 0, y: 1 },
)
/** The fist points its knuckles at the table, away from its edge: quarter turns, on the grid. */
const turn = computed(() => {
  const a = away.value
  return a.y === 1 ? 0 : a.x === -1 ? 90 : a.y === -1 ? 180 : -90
})
/** Where each word of the banner stands: centred on its place, on the grid. */
const wordAt = (sprite: readonly string[]) => {
  const centre = bannerCenter(size.value!, bannerBox.value, props.shape, pixel.value)
  const { w, h } = spriteSize(sprite)
  return { left: px(g(centre.x - (w * pixel.value) / 2)), top: px(g(centre.y - (h * pixel.value) / 2)) }
}

const running: Animation[] = []

/** The fist's travel, in whole steps of pixels: in, blow (twice at a surcoinche), out. */
function animateFist(el: HTMLElement): void {
  const kind = props.strike.kind
  const total = durationOf(kind)
  const [first, second] = impactsOf(kind)
  const a = away.value
  const point = impact.value!
  const edge =
    a.x === -1
      ? point.x
      : a.x === 1
        ? size.value!.w - point.x
        : a.y === -1
          ? point.y
          : size.value!.h - point.y
  /** Beyond the edge, the whole fist out of sight, in five steps of whole pixels. */
  const step = Math.ceil((edge + FIST.h * pixel.value) / (5 * pixel.value)) * pixel.value
  const lift = 6 * pixel.value
  const at = (distance: number, ms: number, steps: number) => ({
    transform: `translate(${px(a.x * distance)}, ${px(a.y * distance)}) rotate(${turn.value}deg)`,
    offset: ms / total,
    easing: `steps(${steps}, end)`,
  })
  const frames =
    kind === 'coinche'
      ? [at(5 * step, 0, 5), at(0, first, 1), at(0, 640, 5), at(5 * step, 900, 1), at(5 * step, total, 1)]
      : [
          at(5 * step, 0, 5),
          at(0, first, 3),
          at(lift, (first + second) / 2, 3),
          at(0, second, 1),
          at(0, 960, 5),
          at(5 * step, 1220, 1),
          at(5 * step, total, 1),
        ]
  running.push(el.animate(frames, { duration: total, fill: 'both', id: 'strike-fist' }))
}

/** Each spark flies out in four steps of its reach, then goes out. */
function animateSparks(): void {
  sparksOf(props.strike.kind).forEach((s, i) => {
    const el = sparkEls.value[i]
    if (!el) return
    const to = s.reach * pixel.value
    running.push(
      el.animate(
        [
          { transform: 'translate(0, 0)', opacity: 1, easing: 'steps(4, end)' },
          {
            transform: `translate(${px(s.dx * to)}, ${px(s.dy * to)})`,
            opacity: 1,
            offset: 0.8,
            easing: 'step-end',
          },
          { transform: `translate(${px(s.dx * to)}, ${px(s.dy * to)})`, opacity: 0 },
        ],
        { duration: 320, delay: s.delay, fill: 'both', id: 'strike-spark' },
      ),
    )
  })
}

/** The banner's words, lit or off at each of its steps, never between. */
function animateBanner(): void {
  const total = durationOf(props.strike.kind)
  const steps = bannerSteps(props.strike.kind, reduced)
  for (const [el, text] of [
    [label.value, 'label'],
    [combo.value, 'combo'],
  ] as const) {
    if (!el) continue
    const frames = [
      { opacity: 0, offset: 0, easing: 'step-end' },
      ...steps.map((s) => ({ opacity: s.text === text ? 1 : 0, offset: s.at / total, easing: 'step-end' })),
    ]
    running.push(el.animate(frames, { duration: total, fill: 'both', id: 'strike-banner' }))
  }
}

onMounted(async () => {
  const el = root.value
  if (!el) return
  size.value = { w: el.clientWidth, h: el.clientHeight }
  await nextTick()
  animateBanner()
  if (reduced) return
  if (fist.value) animateFist(fist.value)
  animateSparks()
})
onBeforeUnmount(() => {
  for (const a of running) a.cancel()
})
</script>

<template>
  <div
    ref="root"
    data-coinche-strike
    class="pointer-events-none absolute inset-0 overflow-hidden"
    aria-hidden="true"
  >
    <template v-if="impact">
      <template v-if="!reduced">
        <!-- The sparks, each two pixels of the grid, flying from the blow -->
        <span
          v-for="(s, i) in sparksOf(strike.kind)"
          :key="i"
          :ref="(e) => (sparkEls[i] = e as HTMLElement)"
          class="absolute"
          :class="{
            'bg-[#ffd23f]': s.ink === 'y',
            'bg-[#ff4fd8]': s.ink === 'p',
            'bg-[#36e6ff]': s.ink === 'c',
          }"
          :style="{
            left: px(impact.x - pixel),
            top: px(impact.y - pixel),
            width: px(2 * pixel),
            height: px(2 * pixel),
            opacity: 0,
          }"
        ></span>
        <!-- The fist, turned about its knuckles, which land on the point of the blow -->
        <div
          ref="fist"
          class="absolute size-0 origin-top-left"
          :style="{ left: px(impact.x), top: px(impact.y), transform: 'translate(-9999px, 0)' }"
        >
          <img
            :src="fistPicture"
            alt=""
            decoding="sync"
            draggable="false"
            class="absolute max-w-none [image-rendering:pixelated]"
            :style="{
              left: px((-FIST.w / 2) * pixel),
              top: px(-2 * pixel),
              width: px(FIST.w * pixel),
              height: px(FIST.h * pixel),
            }"
          />
        </div>
      </template>
      <!-- The banner, across the table: the call, then its combo -->
      <div ref="label" data-strike-stamp class="absolute" :style="{ ...wordAt(labelSprite), opacity: 0 }">
        <PixelArt :sprite="labelSprite" :pixel="pixel" />
      </div>
      <div ref="combo" class="absolute" :style="{ ...wordAt(comboSprite), opacity: 0 }">
        <PixelArt :sprite="comboSprite" :pixel="pixel" />
      </div>
    </template>
  </div>
</template>
