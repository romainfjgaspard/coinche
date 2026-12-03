<script setup lang="ts">
/**
 * The score of a side in stacks of chips, one per value, the figure written above them:
 * the stacks read at a glance, the figure is what counts (docs/DECOR.md).
 */
import { computed } from 'vue'
import { chipStacks } from '../../poker'
import type { Side } from '../../tableScene'
import ChipPile from './ChipPile.vue'

const props = defineProps<{ side: Side; score: number; chip: number }>()

const stacks = computed(() =>
  chipStacks(props.score).map((s) => ({ value: s.value, chips: Array(s.count).fill(s.value) })),
)
/** Nous in gold, Eux in blue, as everywhere; a player of the enculette in ivory. */
const TONES = { us: 'text-gold', them: 'text-them', player: 'text-ivory' } as const
</script>

<template>
  <div class="flex flex-col items-center" :style="{ gap: `${Math.round(chip * 0.12)}px` }">
    <span
      class="font-display leading-none tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,.6)]"
      :class="TONES[side.tone]"
      :style="{ fontSize: `${Math.round(chip * 0.78)}px` }"
      :title="side.label"
      >{{ score }}</span
    >
    <div
      class="flex items-end"
      :style="{ gap: `${Math.round(chip * 0.08)}px`, minHeight: `${chip * 0.4}px` }"
    >
      <ChipPile v-for="s in stacks" :key="s.value" :chips="s.chips" :size="chip" />
    </div>
  </div>
</template>
