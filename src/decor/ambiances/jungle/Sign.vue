<script setup lang="ts">
/**
 * The score painted by hand on a wooden sign, like a beach bar's (docs/DECOR.md): the
 * blank sign is a picture (`pictures.ts`), the app paints a line per side, its name and its
 * figure, which is what counts. Nous in gold and Eux in blue, as everywhere, a player of
 * the enculette in a dark green; each letter edged in dark paint so that it reads on the
 * pale wood. A figure that changes under the screen's eyes is painted again: the old one
 * goes, the new one comes with a stroke of the brush (`repainted`). Without motion
 * (`prefers-reduced-motion`), it changes at once.
 */
import { computed, ref, watch } from 'vue'
import { repainted, signLines } from '../../jungle'
import { MEANING_COLORS } from '../../meaningColors'
import { JUNGLE_PICTURES, asset } from '../../pictures'
import type { Side } from '../../tableScene'

const props = defineProps<{ sides: Side[]; size: number }>()

/** The sign's picture, 120 × 62 on the drawing; its boards between y 4 and 58. */
const picture = asset(JUNGLE_PICTURES.sign)
const HEIGHT = 62
const BOARD = { top: 6, bottom: 57 }
const lines = computed(() => signLines(props.sides))
const LINE = computed(() => (BOARD.bottom - BOARD.top) / lines.value.length)
const type = computed(() => (lines.value.length > 2 ? 0.78 : 1))
const PAINT = { us: MEANING_COLORS.gold, them: MEANING_COLORS.them, player: '#1f5a36' } as const

/** Each figure's stroke of the brush, counted up every time it is painted again. */
const strokes = ref<number[]>([])
let before: number[] | null = null
watch(
  () => props.sides.map((s) => s.score),
  (now) => {
    const again = repainted(before, now)
    strokes.value = now.map((_, i) => (strokes.value[i] ?? 0) + (again[i] ? 1 : 0))
    before = now
  },
  { immediate: true },
)
</script>

<template>
  <svg
    :width="size"
    :height="(size * HEIGHT) / 120"
    :viewBox="`0 0 120 ${HEIGHT}`"
    class="block drop-shadow-[0_3px_4px_rgba(0,0,0,.45)]"
    aria-hidden="true"
  >
    <image :href="picture" width="120" :height="HEIGHT" preserveAspectRatio="none" />
    <g
      font-family="'Segoe Print', 'Bradley Hand', 'Chalkboard SE', 'Comic Sans MS', cursive"
      stroke="#2b1a0c"
      stroke-width="0.9"
      paint-order="stroke"
      stroke-linejoin="round"
    >
      <g v-for="(l, i) in lines" :key="l.label">
        <text
          x="13"
          :y="BOARD.top + LINE * (i + 0.5) + 5 * type"
          :font-size="14 * type"
          font-weight="700"
          :fill="PAINT[l.tone]"
        >
          {{ l.label }}
        </text>
        <text
          :key="strokes[i]"
          class="sign-repaint"
          :class="{ painted: strokes[i] > 0 }"
          x="107"
          :y="BOARD.top + LINE * (i + 0.5) + 6 * type"
          :font-size="18 * type"
          font-weight="700"
          text-anchor="end"
          :fill="PAINT[l.tone]"
        >
          {{ l.figure }}
        </text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
/* A figure painted again: a stroke of the brush from left to right */
.sign-repaint.painted {
  animation: sign-repaint 0.9s ease-out both;
}
@keyframes sign-repaint {
  from {
    clip-path: inset(0 100% 0 0);
    opacity: 0.3;
  }
  to {
    clip-path: inset(0 0 0 0);
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sign-repaint.painted {
    animation: none;
  }
}
</style>
