<script setup lang="ts">
/**
 * The Arcade's table frame on its grid of pixels (docs/DECOR.md, A5): on the PC, the rim
 * around the glass, its corners in steps; the screen's scanlines, one pixel every other
 * one; on both shapes, the neon where the felt has its
 * stitching, a pink tube one pixel wide and a cyan one two pixels out, each in its glow of
 * darker pixels, the corners rounded in steps. The grid starts at the glass's top left
 * corner, where the objects' grid starts too: every pixel of the table is on the same one.
 *
 * The glow breathes slowly (`neon-breathe`, `style.css`); when the coinche strikes the
 * table, the tubes flash at each impact. Without motion (`prefers-reduced-motion`),
 * neither.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { arcadePixel } from '../../arcade'
import { ARCADE_INK, neonFrame } from '../../arcadeArt'
import { type CellRect, bandRuns, grow } from '../../pixels'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'

const props = defineProps<{
  shape: 'phone' | 'pc'
  /** The layout's scale: 1 on the phone, `u` on the PC. */
  unit: number
  /** The glass inside the rim, in screen pixels. */
  width: number
  height: number
  /** The line's insets from the glass's edges, and its rounding. */
  line: { x: number; y: number; radius: number }
  /** On the PC, the rim around the glass and the rounding of the table's outer corners. */
  rim?: { width: number; outer: number; inner: number }
  strike?: Strike | null
}>()

/** The cabinet's dark rim, the Arcade's own (its theme's `rim`). */
const RIM = '#0b0c1a'

const pixel = computed(() => arcadePixel(props.shape, props.unit))
const cells = (length: number) => Math.round(length / pixel.value)
/** The glass in whole pixels, never wider than it: the rim covers what is left. */
const glass = computed(() => ({
  w: Math.floor(props.width / pixel.value),
  h: Math.floor(props.height / pixel.value),
}))
const rimCells = computed(() => (props.rim ? Math.ceil(props.rim.width / pixel.value) : 0))

const lineRect = computed<CellRect>(() => {
  const x = cells(props.line.x)
  const y = cells(props.line.y)
  return { x, y, w: glass.value.w - 2 * x, h: glass.value.h - 2 * y, r: cells(props.line.radius) }
})

/** The rim's band and the neon, in the frame's own colours. */
const steady = computed(() => {
  const g = glass.value
  const inner: CellRect = { x: 0, y: 0, w: g.w, h: g.h, r: props.rim ? cells(props.rim.inner) : 0 }
  const rim = props.rim
    ? { outer: { ...grow(inner, rimCells.value), r: cells(props.rim.outer) }, inner, ink: RIM }
    : undefined
  return neonFrame(lineRect.value, rim)
})
const glow = computed(() => steady.value.filter((r) => r.c === ARCADE_INK.P || r.c === ARCADE_INK.C))
const tubes = computed(() => steady.value.filter((r) => r.c !== ARCADE_INK.P && r.c !== ARCADE_INK.C))
/** The flash of an impact: the tubes' glow lit up to the tubes' own colours. */
const flashRects = computed(() =>
  glow.value.map((r) => ({ ...r, c: r.c === ARCADE_INK.P ? ARCADE_INK.p : ARCADE_INK.c })),
)
/** A band of light just inside the pink tube, lit with the flash. */
const flashBand = computed(() => bandRuns(grow(lineRect.value, -4), grow(lineRect.value, -6), '#ff4fd8'))

const box = computed(() => {
  const o = rimCells.value
  const w = glass.value.w + 2 * o
  const h = glass.value.h + 2 * o
  return {
    viewBox: `${-o} ${-o} ${w} ${h}`,
    style: {
      left: `${-o * pixel.value}px`,
      top: `${-o * pixel.value}px`,
      width: `${w * pixel.value}px`,
      height: `${h * pixel.value}px`,
    },
  }
})

/** The screen's scanlines under the glass: a dim line of one pixel every other pixel. */
const scan = `arcade-scan-${useId()}`

const flash = ref<SVGGElement | null>(null)
const flashes: Animation[] = []
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
watch(
  () => props.strike,
  (strike) => {
    const el = flash.value
    if (!strike || !el || reduced()) return
    for (const a of flashes.splice(0)) a.cancel()
    for (const delay of impactsOf(strike.kind))
      flashes.push(
        el.animate([{ opacity: 1 }, { opacity: 0.6 }, { opacity: 0 }], {
          duration: 520,
          delay,
          easing: 'steps(3, end)',
          fill: 'backwards',
          id: 'strike-react',
        }),
      )
  },
)
onBeforeUnmount(() => {
  for (const a of flashes) a.cancel()
})
</script>

<template>
  <svg
    class="pointer-events-none absolute block"
    :viewBox="box.viewBox"
    :style="box.style"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <defs>
      <pattern :id="scan" width="1" height="2" patternUnits="userSpaceOnUse">
        <rect width="1" height="1" fill="#ffffff" opacity=".022" />
      </pattern>
    </defs>
    <rect :width="glass.w" :height="glass.h" :fill="`url(#${scan})`" />
    <g class="neon-breathe">
      <rect v-for="(r, i) in glow" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" :fill="r.c" />
    </g>
    <rect v-for="(r, i) in tubes" :key="`t${i}`" :x="r.x" :y="r.y" :width="r.w" :height="r.h" :fill="r.c" />
    <g ref="flash" opacity="0">
      <rect v-for="(r, i) in flashRects" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" :fill="r.c" />
      <g opacity=".35">
        <rect v-for="(r, i) in flashBand" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" :fill="r.c" />
      </g>
    </g>
  </svg>
</template>
