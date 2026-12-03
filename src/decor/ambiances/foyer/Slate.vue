<script setup lang="ts">
/**
 * The score in chalk on a slate, in its wooden frame (docs/DECOR.md): one line per side,
 * its name and its figure, which is what counts. Nous in gold chalk and Eux in blue, as
 * everywhere; a player of the enculette in white. The chalk's grain is an SVG filter on
 * these few letters, drawn once.
 */
import { computed, useId } from 'vue'
import { MEANING_COLORS } from '../../meaningColors'
import type { Side } from '../../tableScene'

const props = defineProps<{ sides: Side[]; size: number }>()

const id = useId()
const LINE = 26
const height = computed(() => 20 + props.sides.length * LINE)
/** Chalk in the colours that carry a meaning, unchanged. */
const CHALK = { us: MEANING_COLORS.gold, them: MEANING_COLORS.them, player: '#f1efe8' } as const
</script>

<template>
  <svg
    :width="size"
    :height="(size * height) / 120"
    :viewBox="`0 0 120 ${height}`"
    class="block drop-shadow-[0_3px_4px_rgba(0,0,0,.5)]"
    aria-hidden="true"
  >
    <defs>
      <filter :id="`${id}-chalk`" x="-5%" y="-20%" width="110%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="4" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" result="rough" />
        <feComponentTransfer in="noise" result="holes">
          <feFuncA type="linear" slope="2.2" intercept="-0.55" />
        </feComponentTransfer>
        <feComposite in="rough" in2="holes" operator="in" />
      </filter>
    </defs>
    <rect width="120" :height="height" rx="5" fill="#7a5233" />
    <rect
      x="1"
      y="1"
      width="118"
      :height="height - 2"
      rx="4.5"
      fill="none"
      stroke="#a4774f"
      stroke-width="1"
    />
    <rect x="6" y="6" width="108" :height="height - 12" rx="2" fill="#2d3532" />
    <ellipse cx="40" :cy="height / 2" rx="34" ry="10" fill="#fff" opacity="0.04" />
    <ellipse cx="86" :cy="height / 2 + 6" rx="22" ry="8" fill="#fff" opacity="0.03" />
    <g
      :filter="`url(#${id}-chalk)`"
      font-family="'Segoe Print', 'Bradley Hand', 'Chalkboard SE', 'Comic Sans MS', cursive"
    >
      <template v-for="(s, i) in sides" :key="s.label">
        <text x="14" :y="10 + LINE * (i + 0.5) + 6" font-size="15" :fill="CHALK[s.tone]">{{ s.label }}</text>
        <text
          x="106"
          :y="10 + LINE * (i + 0.5) + 7"
          font-size="19"
          font-weight="700"
          text-anchor="end"
          :fill="CHALK[s.tone]"
        >
          {{ s.score }}
        </text>
      </template>
      <line
        v-if="sides.length === 2"
        x1="14"
        :y1="10 + LINE"
        x2="106"
        :y2="10 + LINE"
        stroke="#f1efe8"
        stroke-opacity="0.35"
        stroke-width="1.2"
      />
    </g>
  </svg>
</template>
