<script setup lang="ts">
/**
 * The print of a café's coinche mat, over the bar felts (docs/DECOR.md): a double border,
 * the four suits in the corners, a medallion in the middle with "COINCHE" and "BELOTE ·
 * REBELOTE" along its rings. No brand. The border and the corners are placed in
 * percentages, so that they fit every shape; the medallion keeps its round shape, sized on
 * the short side of the surface. One ink, like a real print. The medallion is a picture
 * retouched with ChatGPT (`medallion`); the border and the corners are drawn.
 *
 * Given an `edge` (the PC table, whose blocks sit near the corners of the felt), the
 * border hugs the edge of the felt, in pixels and rounded like it, and the suits sit on
 * the border of the short sides: nothing printed goes under a block.
 */
import type { Orientation } from '../decor/feltLooks'

/** The border along the edge, in pixels from it: its two lines and their rounding. */
export interface MatEdge {
  outer: number
  inner: number
  radius: number
}

const props = defineProps<{
  orientation: Orientation
  ink: string
  suitSize: number
  edge?: MatEdge
  /** The medallion's picture (`pictures.ts`). */
  medallion: string
}>()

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
const px = (n: number) => `${Math.round(n)}px`

/**
 * On the edge: two suits on each short side, between the two lines, where no block nor
 * the partner's bid ever sits.
 */
const SIDE_SUITS = [
  { glyph: '♠', side: 'left', at: '35%' },
  { glyph: '♣', side: 'left', at: '65%' },
  { glyph: '♥', side: 'right', at: '35%' },
  { glyph: '♦', side: 'right', at: '65%' },
] as const
const lineStyle = (inset: number, width: number, opacity: number) => ({
  inset: px(inset),
  borderRadius: px(Math.max(props.edge!.radius - inset, 0)),
  border: `${Math.max(width, 1)}px solid color-mix(in srgb, ${props.ink} ${opacity * 100}%, transparent)`,
})
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
    <template v-if="edge">
      <div class="absolute" :style="lineStyle(edge.outer, suitSize / 8, 0.6)"></div>
      <div data-table-line class="absolute" :style="lineStyle(edge.inner, suitSize / 20, 0.5)"></div>
      <!-- Each suit on a patch of the cloth, so that the border stops around it -->
      <div
        v-for="s in SIDE_SUITS"
        :key="s.glyph"
        class="absolute flex items-center justify-center"
        :style="{
          [s.side]: px((edge.outer + edge.inner) / 2 - suitSize * 0.55),
          top: s.at,
          width: px(suitSize * 1.1),
          height: px(suitSize * 1.1),
          translate: '0 -50%',
          backgroundColor: 'var(--felt-cloth)',
          color: ink,
          fontSize: px(suitSize),
          lineHeight: 1,
        }"
      >
        <span class="opacity-60">{{ s.glyph }}</span>
      </div>
    </template>
    <svg class="absolute inset-0 h-full w-full" fill="none" :stroke="ink" aria-hidden="true">
      <rect
        v-if="!edge"
        :x="corners.outer.x"
        :y="corners.outer.y"
        :width="less(corners.outer.x)"
        :height="less(corners.outer.y)"
        :stroke-width="suitSize / 8"
        stroke-opacity="0.6"
      />
      <rect
        v-if="!edge"
        :x="corners.inner.x"
        :y="corners.inner.y"
        :width="less(corners.inner.x)"
        :height="less(corners.inner.y)"
        :stroke-width="suitSize / 20"
        stroke-opacity="0.5"
      />
      <text
        v-for="s in edge ? [] : SUITS"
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
        <image data-medallion :href="medallion" x="-100" y="-100" width="200" height="200" opacity="0.9" />
      </svg>
    </svg>
  </div>
</template>
