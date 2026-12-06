<script setup lang="ts">
/**
 * The finesses of all games, player by player: `StatsFinesses` fed by the players' lines.
 * The tens taken are counted on the archives that have them only, and the block says how
 * many games do not.
 */
import { computed } from 'vue'
import type { PlayerStats } from '../game/statsGlobal'
import { nameOf } from '../stores/roster'
import StatsFinesses, { type FinesseRow } from './StatsFinesses.vue'
import { untalliedTensNote } from './statsHelp'

const props = defineProps<{
  players: PlayerStats[]
  /** Games that do not count the tens taken under a finesse (`untalliedTens`) */
  untalliedTens: number
  phone?: boolean
}>()

const rows = computed<FinesseRow[]>(() =>
  props.players.map((j) => ({
    id: j.player,
    name: nameOf(j.player),
    tried: j.finesses,
    passed: j.finessesPassed,
    tenTaken: j.finessesTenTaken,
    failed: j.finessesFailed,
    tenOf: j.finessesTenOf,
  })),
)
</script>

<template>
  <StatsFinesses :rows="rows" :note="untalliedTensNote(untalliedTens)" :phone="phone" />
</template>
