<script setup lang="ts">
/**
 * The print of a café's coinche mat, over the bar felts (docs/DECOR.md): a double border,
 * the four suits in the corners, a medallion in the middle with "COINCHE" and "BELOTE ·
 * REBELOTE" along its rings. No brand. The border and the corners are placed in
 * percentages, so that they fit every shape; the medallion keeps its round shape, sized on
 * the short side of the surface. One ink, like a real print.
 */
import { useId } from 'vue'
import type { Orientation } from '../decor/feltLooks'

const props = defineProps<{ orientation: Orientation; ink: string; suitSize: number }>()

const id = useId()
const corners =
  props.orientation === 'portrait'
    ? {
        x: ['9%', '91%'],
        y: ['5.5%', '94.5%'],
        outer: { x: '3.5%', y: '2.5%' },
        inner: { x: '5%', y: '3.3%' },
      }
    : {
        x: ['5.5%', '94.5%'],
        y: ['11%', '89%'],
        outer: { x: '2.5%', y: '4%' },
        inner: { x: '3.3%', y: '6%' },
      }
const SUITS = [
  { glyph: '♠', x: 0, y: 0 },
  { glyph: '♥', x: 1, y: 0 },
  { glyph: '♣', x: 0, y: 1 },
  { glyph: '♦', x: 1, y: 1 },
] as const
const less = (p: string) => `${100 - 2 * parseFloat(p)}%`
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
    <svg class="absolute inset-0 h-full w-full" fill="none" :stroke="ink" aria-hidden="true">
      <rect
        :x="corners.outer.x"
        :y="corners.outer.y"
        :width="less(corners.outer.x)"
        :height="less(corners.outer.y)"
        :stroke-width="suitSize / 8"
        stroke-opacity="0.6"
      />
      <rect
        :x="corners.inner.x"
        :y="corners.inner.y"
        :width="less(corners.inner.x)"
        :height="less(corners.inner.y)"
        :stroke-width="suitSize / 20"
        stroke-opacity="0.5"
      />
      <text
        v-for="s in SUITS"
        :key="s.glyph"
        :x="corners.x[s.x]"
        :y="corners.y[s.y]"
        text-anchor="middle"
        dominant-baseline="central"
        :font-size="suitSize"
        :fill="ink"
        fill-opacity="0.6"
        stroke="none"
      >
        {{ s.glyph }}
      </text>
      <!-- The medallion: sized on the short side, round whatever the surface -->
      <svg width="100%" height="100%" viewBox="-180 -180 360 360" overflow="visible">
        <defs>
          <path :id="`${id}-top`" d="M -70 0 A 70 70 0 0 1 70 0" />
          <path :id="`${id}-bottom`" d="M -84 0 A 84 84 0 0 0 84 0" />
        </defs>
        <circle r="100" stroke-width="3" stroke-opacity="0.6" />
        <circle r="93" stroke-width="1.2" stroke-opacity="0.5" />
        <g :fill="ink" fill-opacity="0.65" stroke="none" class="font-display">
          <text font-size="24" letter-spacing="7">
            <textPath :href="`#${id}-top`" startOffset="50%" text-anchor="middle">COINCHE</textPath>
          </text>
          <text font-size="12" letter-spacing="3">
            <textPath :href="`#${id}-bottom`" startOffset="50%" text-anchor="middle">
              BELOTE · REBELOTE
            </textPath>
          </text>
          <text x="-80" y="0" font-size="11" text-anchor="middle" dominant-baseline="central">◆</text>
          <text x="80" y="0" font-size="11" text-anchor="middle" dominant-baseline="central">◆</text>
        </g>
      </svg>
    </svg>
  </div>
</template>
