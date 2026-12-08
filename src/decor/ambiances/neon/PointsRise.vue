<script setup lang="ts">
/**
 * The points that rise on the Arcade (docs/DECOR.md, A8): when a trick gathered under the
 * eyes of the player lands, its worth ("+25") rises in pixels over its pile, in
 * the colour of the side it scores for, and fades; "BELOTE !" under it when it completes a
 * belote (`risingLines`). It rises by whole pixels of the grid. Without motion
 * (`prefers-reduced-motion`), nothing rises.
 */
import { type ComponentPublicInstance, onBeforeUnmount, ref, watch } from 'vue'
import { gatherSeen, pixelPath, risingLines } from '../../arcade'
import { scoreLine } from '../../arcadeArt'
import { type Sprite, spriteSize } from '../../pixels'
import type { Box, Gathered, Seat, Side } from '../../tableScene'
import { GATHER_MS } from '../../../composables/useTrickMotion'
import PixelArt from './PixelArt.vue'

const props = defineProps<{
  pixel: number
  large: boolean
  sides: Side[]
  gathered: Gathered | null
  piles: Partial<Record<Seat, Box>>
}>()

interface Rise {
  id: number
  left: number
  top: number
  lines: { sprite: Sprite; ink: Record<string, string> }[]
}
const rises = ref<Rise[]>([])
const RISE_MS = 1500
/** How far the points rise, in pixels of the grid. */
const RISE_CELLS = 14
let next = 0
const timers = new Set<ReturnType<typeof setTimeout>>()
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const snap = (v: number) => Math.round(v / props.pixel) * props.pixel
const later = (run: () => void, ms: number) => {
  const timer = setTimeout(() => {
    timers.delete(timer)
    run()
  }, ms)
  timers.add(timer)
}

watch(
  () => props.gathered,
  (now, before) => {
    const pile = now && props.piles[now.seat]
    if (!now || !pile || !gatherSeen(before ?? null, now) || reduced()) return
    const lines = risingLines(now, props.sides).map((l) => scoreLine(l.text, l.tone, props.large))
    const w = Math.max(...lines.map((l) => spriteSize(l.sprite).w)) * props.pixel
    const h = lines.reduce((sum, l) => sum + spriteSize(l.sprite).h, 0) * props.pixel
    const rise: Rise = {
      id: next++,
      left: snap(pile.x + pile.w / 2 - w / 2),
      // From the top of the pile, never so high that the rise leaves the glass.
      top: snap(Math.max(pile.y - h / 2, (RISE_CELLS + 8) * props.pixel)),
      lines,
    }
    // Once the trick has landed on its pile.
    later(() => {
      rises.value.push(rise)
      later(() => (rises.value = rises.value.filter((r) => r.id !== rise.id)), RISE_MS)
    }, GATHER_MS)
  },
)

/** A rise starts moving as soon as it is drawn, once. */
const started = new Set<number>()
function lift(id: number, el: Element | ComponentPublicInstance | null) {
  if (!(el instanceof HTMLElement) || started.has(id)) return
  started.add(id)
  el.animate(
    pixelPath(
      [
        [0, 0],
        [0, -RISE_CELLS],
      ],
      props.pixel,
    ),
    { duration: RISE_MS, fill: 'forwards' },
  )
  el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], {
    duration: RISE_MS,
    easing: 'steps(4, end)',
    fill: 'forwards',
  })
}
onBeforeUnmount(() => {
  for (const t of timers) clearTimeout(t)
})
</script>

<template>
  <div
    v-for="r in rises"
    :key="r.id"
    :ref="(el) => lift(r.id, el)"
    class="absolute flex flex-col items-center"
    :style="{ left: `${r.left}px`, top: `${r.top}px` }"
  >
    <PixelArt v-for="(line, i) in r.lines" :key="i" :sprite="line.sprite" :ink="line.ink" :pixel="pixel" />
  </div>
</template>
