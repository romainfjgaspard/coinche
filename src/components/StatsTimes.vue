<script setup lang="ts">
/**
 * Thinking times as distributions: one coloured grid for bidding, one for playing a card, a
 * row per player, the average as summary column; `only` shows one of them. Pauses are not
 * in them.
 *
 * Each grid counts the decisions that fell into a band of time, or the time spent in it
 * (the share of the player's whole thinking time): four thoughts of 30 s then weigh what
 * they cost. It opens on the time spent.
 */
import { computed, ref } from 'vue'
import type { PlayerId } from '../game/players'
import {
  TIME_BOUNDS,
  type TimeMeasure,
  type Times,
  averageOf,
  histogram,
  timeLabel,
  timeSpread,
} from '../game/statsBidding'
import { nameOf } from '../stores/roster'
import DistributionGrid, { type GridHead, type GridMeasure, type GridSeries } from './DistributionGrid.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  players: PlayerId[]
  colors: Record<PlayerId, string>
  times: Map<PlayerId, Times>
  /** One grid only: the time to bid sits with the bidding, the time to play with the play. */
  only?: 'bids' | 'cards'
}>()

const categories = histogram([], TIME_BOUNDS, timeLabel).map((t) => `${t.label} s`)
const MEASURES: GridMeasure = {
  label: 'Compter',
  options: [
    { id: 'decisions', label: 'les décisions' },
    { id: 'time', label: 'le temps passé' },
  ],
}
const summaryHeads: GridHead[] = [{ label: 'MOY.', title: 'temps moyen d’une décision' }]

/** Seconds as a short duration: « 4,2 s », « 3 min 05 », « 1 h 02 ». */
function seconds(v: number): string {
  if (v < 60) return `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0s`
  const s = Math.round(v)
  if (s < 3600) return `${Math.floor(s / 60)}\u00a0min\u00a0${String(s % 60).padStart(2, '0')}`
  return `${Math.floor(s / 3600)}\u00a0h\u00a0${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`
}
const decisions = (n: number): string => `${n} ${n > 1 ? 'décisions' : 'décision'}`

const bidMeasure = ref<TimeMeasure>('time')
const cardMeasure = ref<TimeMeasure>('time')

function series(what: 'bids' | 'cards', measure: TimeMeasure): GridSeries[] {
  return props.players
    .filter((p) => (props.times.get(p)?.[what].length ?? 0) > 0)
    .map((p) => {
      const v = props.times.get(p)![what]
      const total = v.reduce((s, x) => s + x, 0)
      return {
        id: p,
        name: nameOf(p),
        color: props.colors[p],
        counts: timeSpread(v, measure),
        summary: [
          {
            text: seconds(averageOf(v)!),
            tip: `en moyenne, sur ${decisions(v.length)} ; ${seconds(total)} de réflexion en tout`,
          },
        ],
      }
    })
}
const calls = computed(() => series('bids', bidMeasure.value))
const cards = computed(() => series('cards', cardMeasure.value))
const countLabel = (measure: TimeMeasure) => (n: number) =>
  measure === 'time' ? seconds(Math.round(n * 10) / 10) : decisions(n)
</script>

<template>
  <section v-if="only !== 'cards'">
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Temps pour annoncer"
      help="reflexion"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Selon le temps pris : la part de son temps de réflexion passée dans chaque tranche, ou la part de ses
      enchères. La coinche, hors tour, n'y est pas.
    </p>
    <DistributionGrid
      v-model:measure="bidMeasure"
      :series="calls"
      :categories="categories"
      :measures="MEASURES"
      :count-label="countLabel(bidMeasure)"
      :share="bidMeasure === 'time' ? 'de son temps pour annoncer' : 'de ses enchères'"
      :summary-heads="summaryHeads"
      category-width="3.6rem"
      empty="Aucun temps mesuré pour l'instant."
    />
  </section>
  <section v-if="only !== 'bids'">
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Temps pour jouer"
      help="reflexion"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Selon le temps pris : la part de son temps de réflexion passée dans chaque tranche, ou la part de ses
      cartes. La dernière carte, jouée d'office, n'y est pas.
    </p>
    <DistributionGrid
      v-model:measure="cardMeasure"
      :series="cards"
      :categories="categories"
      :measures="MEASURES"
      :count-label="countLabel(cardMeasure)"
      :share="cardMeasure === 'time' ? 'de son temps pour jouer' : 'de ses cartes'"
      :summary-heads="summaryHeads"
      category-width="3.6rem"
      empty="Aucun temps mesuré pour l'instant."
    />
  </section>
</template>
