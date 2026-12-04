<script setup lang="ts">
/**
 * The coinche striking the table (docs/DECOR.md), drawn over the felt and its objects,
 * under the cards: a fist comes in from the side of the one who struck and hits the table
 * in front of them, a ring spreads from the blow, and a stamp « COINCHE ! » is printed
 * next to the contract. A surcoinche hits twice, harder: « SURCOINCHE ! ». About a second,
 * and nothing waits for it: no click is caught, nothing is laid out again.
 *
 * Without motion (`prefers-reduced-motion`): no fist, no ring; the stamp fades in and out.
 * Every movement is a Web Animation whose id starts with `strike`, so that a capture can
 * stop them all at the impact.
 *
 * The fist is a picture made with ChatGPT (`STRIKE_FIST`, loaded with the table); the app
 * draws its shadow, the ring and the stamp. The drawn fist below it stays until the picture
 * is validated on mock-ups.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { STRIKE_FIST, asset } from '../decor/pictures'
import { type Point, approachFrom, durationOf, fistImpact, impactsOf, stampCenter } from '../decor/strike'
import type { TableSpots } from '../decor/tableScene'
import type { Strike } from '../stores/strike'

const props = defineProps<{ strike: Strike; spots: TableSpots; shape: 'phone' | 'pc' }>()

const root = ref<HTMLElement | null>(null)
const fist = ref<HTMLElement | null>(null)
const rings = ref<HTMLElement[]>([])
const stamp = ref<HTMLElement | null>(null)
const size = ref<{ w: number; h: number } | null>(null)
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const unit = computed(() => (props.shape === 'pc' ? props.spots.unit : 1))
const fistPicture: string | null = asset(STRIKE_FIST)
/**
 * The picture's width, in fist widths: its hand, thumb included, is as wide as the drawn
 * one's; its knuckles, at its top, where the drawn ones were, at the point of impact.
 */
const PICTURE_WIDTH = 0.85
const PICTURE_TOP = 0.64
/** The fist's width; its height, sleeve included, is 1.4 times that. */
const fistSize = computed(() => Math.round((props.shape === 'pc' ? 118 : 62) * unit.value))
const label = computed(() => (props.strike.kind === 'surcoinche' ? 'SURCOINCHE !' : 'COINCHE !'))
const fontSize = computed(() => Math.round((props.shape === 'pc' ? 50 : 25) * unit.value))
/** The stamp's box, from its text: a heavy capital is about 0.72 of the font's size wide. */
const stampBox = computed(() => ({
  w: Math.round(label.value.length * fontSize.value * 0.72 + fontSize.value * 1.1),
  h: Math.round(fontSize.value * 1.7),
}))

const impact = computed<Point | null>(() =>
  size.value ? fistImpact(props.spots, props.strike.seat, size.value, fistSize.value * 0.45) : null,
)
const away = computed<Point>(() =>
  impact.value && size.value ? approachFrom(impact.value, size.value) : { x: 0, y: 1 },
)
/** The fist points its knuckles at the table, away from its edge. */
const turn = computed(() => {
  const a = away.value
  return a.y === 1 ? 0 : a.x === -1 ? 90 : a.y === -1 ? 180 : -90
})
const stampAt = computed<Point | null>(() =>
  size.value ? stampCenter(props.spots, size.value, stampBox.value) : null,
)
const px = (n: number) => `${Math.round(n)}px`

const running: Animation[] = []

function animateFist(el: HTMLElement): void {
  const kind = props.strike.kind
  const total = durationOf(kind)
  const [first, second] = impactsOf(kind)
  const a = away.value
  /** From beyond the edge, as far as the fist must travel to reach its point. */
  const point = impact.value!
  const reach =
    (a.x === -1
      ? point.x
      : a.x === 1
        ? size.value!.w - point.x
        : a.y === -1
          ? point.y
          : size.value!.h - point.y) +
    fistSize.value * 1.1
  const at = (k: number, scale: number, opacity = 1, ms = 0) => ({
    transform: `translate(${px(a.x * reach * k)}, ${px(a.y * reach * k)}) rotate(${turn.value}deg) scale(${scale})`,
    opacity,
    offset: ms / total,
  })
  const frames =
    kind === 'coinche'
      ? [
          at(1, 1.2, 0, 0),
          at(0.55, 1.15, 1, 90),
          at(0, 1, 1, first),
          at(0, 0.88, 1, first + 40),
          at(0, 1, 1, first + 130),
          at(0, 1, 1, 620),
          at(0.6, 1, 0, 900),
          at(0.6, 1, 0, total),
        ]
      : [
          at(1, 1.2, 0, 0),
          at(0.55, 1.15, 1, 90),
          at(0, 1, 1, first),
          at(0, 0.86, 1, first + 40),
          at(0.18, 1.18, 1, (first + second) / 2 + 20),
          at(0, 1, 1, second),
          at(0, 0.82, 1, second + 40),
          at(0, 1, 1, second + 130),
          at(0, 1, 1, 950),
          at(0.6, 1, 0, 1220),
          at(0.6, 1, 0, total),
        ]
  running.push(el.animate(frames, { duration: total, easing: 'linear', fill: 'both', id: 'strike-fist' }))
}

function animateRing(el: HTMLElement, delay: number, strong: boolean): void {
  running.push(
    el.animate(
      [
        { transform: 'scale(.3)', opacity: strong ? 0.85 : 0.65 },
        { transform: `scale(${strong ? 1.9 : 1.6})`, opacity: 0 },
      ],
      { duration: 420, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both', id: 'strike-ring' },
    ),
  )
}

function animateStamp(el: HTMLElement): void {
  const kind = props.strike.kind
  const total = durationOf(kind)
  if (reduced) {
    running.push(
      el.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 0.95, offset: 0.15 },
          { opacity: 0.95, offset: 0.75 },
          { opacity: 0, offset: 1 },
        ],
        { duration: total, fill: 'both', id: 'strike-stamp' },
      ),
    )
    return
  }
  const [first, second] = impactsOf(kind)
  const life = total - first
  const t = (ms: number) => (ms - first) / life
  const frame = (ms: number, scale: number, opacity: number) => ({
    transform: `rotate(-9deg) scale(${scale})`,
    opacity,
    offset: t(ms),
  })
  const pulse = second
    ? [frame(second, 1, 0.95), frame(second + 60, 1.12, 1), frame(second + 160, 1, 0.95)]
    : []
  running.push(
    el.animate(
      [
        frame(first, 1.9, 0),
        frame(first + 110, 1, 0.95),
        frame(first + 160, 1.05, 0.95),
        frame(first + 230, 1, 0.95),
        ...pulse,
        frame(total - 260, 1, 0.95),
        frame(total, 1, 0),
      ],
      { duration: life, delay: first, easing: 'ease-out', fill: 'both', id: 'strike-stamp' },
    ),
  )
}

onMounted(async () => {
  const el = root.value
  if (!el) return
  size.value = { w: el.clientWidth, h: el.clientHeight }
  await nextTick()
  if (stamp.value) animateStamp(stamp.value)
  if (reduced) return
  if (fist.value) animateFist(fist.value)
  impactsOf(props.strike.kind).forEach((ms, i) => {
    const ring = rings.value[i]
    if (ring) animateRing(ring, ms, i > 0)
  })
})
onBeforeUnmount(() => {
  for (const a of running) a.cancel()
})
</script>

<template>
  <div ref="root" data-coinche-strike class="pointer-events-none absolute inset-0" aria-hidden="true">
    <template v-if="impact && stampAt">
      <!-- The stamp printed on the table, under the fist that passes over it -->
      <div
        ref="stamp"
        data-strike-stamp
        class="absolute flex items-center justify-center rounded-[10px] font-sans font-black tracking-[.06em] whitespace-nowrap text-red-card"
        :style="{
          left: px(stampAt.x - stampBox.w / 2),
          top: px(stampAt.y - stampBox.h / 2),
          width: px(stampBox.w),
          height: px(stampBox.h),
          fontSize: px(fontSize),
          border: `${px(Math.max(3, fontSize / 8))} solid currentColor`,
          background: 'rgba(250, 246, 236, .9)',
          boxShadow: '0 4px 14px rgba(0,0,0,.35)',
          opacity: 0,
        }"
      >
        {{ label }}
      </div>
      <template v-if="!reduced">
        <div
          v-for="(ms, i) in impactsOf(strike.kind)"
          :key="ms"
          :ref="(el) => (rings[i] = el as HTMLElement)"
          class="absolute rounded-[50%] border-white/70"
          :style="{
            left: px(impact.x - fistSize * 0.8),
            top: px(impact.y - fistSize * 0.35),
            width: px(fistSize * 1.6),
            height: px(fistSize * 0.7),
            borderWidth: px(Math.max(2, fistSize / 22)),
            opacity: 0,
          }"
        ></div>
        <div
          ref="fist"
          class="absolute"
          :style="{
            left: px(impact.x - fistSize / 2),
            top: px(impact.y - fistSize * 0.7),
            width: px(fistSize),
            height: px(fistSize * 1.4),
            opacity: 0,
          }"
        >
          <!--
            The fist seen from above as it strikes, its knuckles at the middle of the box: the
            picture, or the drawing until it is validated (the back of the hand, its knuckles in
            a row at the far end, the thumb folded along its side, the fingers curled under it
            out of sight; its cuff and sleeve below).
          -->
          <img
            v-if="fistPicture"
            :src="fistPicture"
            alt=""
            draggable="false"
            class="absolute max-w-none drop-shadow-[0_6px_6px_rgba(0,0,0,.45)]"
            :style="{
              left: px((fistSize * (1 - PICTURE_WIDTH)) / 2),
              top: px(fistSize * PICTURE_TOP),
              width: px(fistSize * PICTURE_WIDTH),
            }"
          />
          <svg
            v-else
            viewBox="0 0 100 140"
            class="absolute inset-x-0 overflow-visible drop-shadow-[0_6px_6px_rgba(0,0,0,.45)]"
            :style="{ top: px(fistSize * 0.52), width: px(fistSize), height: px(fistSize * 1.4) }"
          >
            <path d="M22 104 L78 104 L84 140 L16 140 Z" fill="#2c3b58" />
            <path d="M22 104 L78 104 L79 112 L21 112 Z" fill="#22304a" />
            <rect
              x="20"
              y="92"
              width="60"
              height="14"
              rx="4"
              fill="#f2eee5"
              stroke="#4a3426"
              stroke-width="2"
            />
            <!-- The thumb, folded along the side of the hand, its tip forward by the first knuckle -->
            <path
              d="M27 76 C17 72 12 56 14 44 C15 35 21 30 27 33 C32 37 33 52 31 66 Z"
              fill="#e2a982"
              stroke="#4a3426"
              stroke-width="2.5"
              stroke-linejoin="round"
            />
            <path
              d="M16 43 C16 37 20 34 24 36 C26 39 25 44 21 46 C18 47 16 46 16 43 Z"
              fill="#f3d2bb"
              stroke="#b97f5b"
              stroke-width="1.5"
            />
            <!-- The back of the hand, its outline rising in four knuckles -->
            <path
              d="M30 96 C25 82 22 66 23 50 C23 38 25 30 30 26 Q33 17 41 18 Q47 11 53 16 Q60 11 66 18 Q74 18 75 27 C79 34 80 42 79 52 C78 68 75 82 70 96 Z"
              fill="#e8b28a"
              stroke="#4a3426"
              stroke-width="2.5"
              stroke-linejoin="round"
            />
            <!-- Light on the knuckles, and the tendons running back to the wrist -->
            <g fill="#f6cdaa">
              <ellipse cx="36" cy="25" rx="5" ry="3.5" />
              <ellipse cx="47" cy="21" rx="5" ry="3.5" />
              <ellipse cx="59" cy="21" rx="5" ry="3.5" />
              <ellipse cx="69" cy="26" rx="4.5" ry="3.2" />
            </g>
            <g stroke="#d39b74" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0.6">
              <path d="M46 32 C47 46 48 58 48 70" />
              <path d="M59 32 C58 46 56 58 55 70" />
            </g>
          </svg>
        </div>
      </template>
    </template>
  </div>
</template>
