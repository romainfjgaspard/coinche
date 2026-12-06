<script setup lang="ts">
/**
 * The finesses of the game shown (in progress or read back), player by player, the most
 * tried first: `StatsFinesses` fed by the game view.
 */
import { computed } from 'vue'
import { nameOf } from '../stores/roster'
import { injectGameView } from '../composables/useGameView'
import StatsFinesses, { type FinesseRow } from './StatsFinesses.vue'

defineProps<{ phone?: boolean }>()

const game = injectGameView()

const rows = computed<FinesseRow[]>(() =>
  game.seating.value
    .map((p) => {
      const t = game.finesseCounts.value.get(p)
      const tried = t?.tried ?? 0
      return {
        id: p,
        name: nameOf(p),
        tried,
        passed: t?.passed ?? 0,
        tenTaken: t?.tenTaken ?? 0,
        failed: t?.failed ?? 0,
        tenOf: tried,
      }
    })
    .sort((a, b) => b.tried - a.tried),
)
</script>

<template>
  <StatsFinesses :rows="rows" :phone="phone" />
</template>
