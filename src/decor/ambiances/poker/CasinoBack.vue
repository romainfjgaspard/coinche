<script setup lang="ts">
/**
 * The poker ambiance's own back: a casino deck, deep red, a white border, a fine diamond
 * lattice and, in the middle, an oval with the four suits. Drawn on a 100 × 144 card, in
 * bold shapes that still read on the phone's smallest backs.
 */
import { computed, useId } from 'vue'
import { sideBackTurn, type SideSeat } from '../../sideBackTurn'

const props = defineProps<{ seat?: SideSeat }>()

const W = 100
const H = 144
const viewBox = computed(() => (props.seat ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`))
const turn = computed(() => (props.seat ? sideBackTurn(props.seat, W, H) : undefined))
const RED = '#8e1523'
const CREAM = '#f4ecdc'
const pattern = `${useId()}-diamonds`
</script>

<template>
  <svg class="block h-full w-full" :viewBox="viewBox" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern :id="pattern" width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="none" :stroke="CREAM" stroke-width="1.1" opacity="0.42" />
      </pattern>
    </defs>
    <g :transform="turn">
      <rect :width="W" :height="H" :fill="RED" />
      <rect x="5" y="5" :width="W - 10" :height="H - 10" fill="none" :stroke="CREAM" stroke-width="5" />
      <rect x="11" y="11" :width="W - 22" :height="H - 22" :fill="`url(#${pattern})`" />
      <ellipse cx="50" cy="72" rx="30" ry="42" :fill="RED" :stroke="CREAM" stroke-width="4" />
      <ellipse cx="50" cy="72" rx="23" ry="34" fill="none" :stroke="CREAM" stroke-width="1.4" opacity="0.8" />
      <g :fill="CREAM" font-size="20" text-anchor="middle" dominant-baseline="central">
        <text x="50" y="50">♠</text>
        <text x="36" y="72">♦</text>
        <text x="64" y="72">♣</text>
        <text x="50" y="94">♥</text>
      </g>
    </g>
  </svg>
</template>
