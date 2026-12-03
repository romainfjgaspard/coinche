<script setup lang="ts">
/**
 * The foyer's own back: a beer coaster printed on cream board, a red ring, a frothing
 * mug in the middle, no brand. Drawn on a 100 × 144 card, in bold shapes that still read
 * on the phone's smallest backs; the same motif in each half, like a two-way deck.
 */
import { computed } from 'vue'
import { sideBackTurn, type SideSeat } from '../../sideBackTurn'

const props = defineProps<{ seat?: SideSeat }>()

const W = 100
const H = 144
const viewBox = computed(() => (props.seat ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`))
const turn = computed(() => (props.seat ? sideBackTurn(props.seat, W, H) : undefined))
const RED = '#a3262b'
const CREAM = '#efe2c4'
/** The motif in each half of the card. */
const HALVES = [38, 106]
</script>

<template>
  <svg class="block h-full w-full" :viewBox="viewBox" preserveAspectRatio="none" aria-hidden="true">
    <g :transform="turn">
      <rect :width="W" :height="H" :fill="CREAM" />
      <rect
        x="5"
        y="5"
        :width="W - 10"
        :height="H - 10"
        rx="6"
        fill="none"
        :stroke="RED"
        stroke-width="3.5"
      />
      <line
        x1="16"
        :y1="H / 2"
        :x2="W - 16"
        :y2="H / 2"
        :stroke="RED"
        stroke-width="1.5"
        stroke-dasharray="4 3"
      />
      <g v-for="(cy, i) in HALVES" :key="i" :transform="i === 1 ? `rotate(180 50 ${cy})` : undefined">
        <circle cx="50" :cy="cy" r="28" :fill="RED" />
        <circle
          cx="50"
          :cy="cy"
          r="23"
          fill="none"
          :stroke="CREAM"
          stroke-width="2"
          stroke-dasharray="3 2.5"
        />
        <!-- The mug: its body, its handle, its head of foam -->
        <rect x="38" :y="cy - 8" width="19" height="22" rx="2.5" :fill="CREAM" />
        <path
          :d="`M57 ${cy - 3} h5 a4 4 0 0 1 4 4 v5 a4 4 0 0 1 -4 4 h-5`"
          fill="none"
          :stroke="CREAM"
          stroke-width="3"
        />
        <path
          :d="`M36 ${cy - 7} a4 4 0 0 1 5 -6 a5 5 0 0 1 8 -2 a5 5 0 0 1 8 2 a4 4 0 0 1 2 6 Z`"
          fill="#fbf6ea"
        />
        <rect x="42" :y="cy - 3" width="3" height="14" rx="1.5" :fill="RED" opacity="0.5" />
        <rect x="50" :y="cy - 3" width="3" height="14" rx="1.5" :fill="RED" opacity="0.5" />
      </g>
    </g>
  </svg>
</template>
