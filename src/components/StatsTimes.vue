<script setup lang="ts">
/**
 * Thinking times as distributions: one coloured grid for bidding, one for playing a card, a
 * row per player, the average as summary column. Pauses are not in them.
 *
 * Each grid reads as a share of the player's decisions (his bids, his cards) that fell into
 * a band of time, or as a share of his whole thinking time spent in it: four thoughts of
 * 30 s then weigh what they cost. It opens on the thinking time. The sentence above a grid
 * describes the reading chosen only, with an example taken from its first row.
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
  topBand,
} from '../game/statsBidding'
import { nameOf } from '../stores/roster'
import DistributionGrid, { type GridHead, type GridMeasure, type GridSeries } from './DistributionGrid.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  players: PlayerId[]
  colors: Record<PlayerId, string>
  times: Map<PlayerId, Times>
}>()

const categories = histogram([], TIME_BOUNDS, timeLabel).map((t) => `${t.label} s`)
/** The two readings of a grid, named after what the player decides in it: « ses enchères », « ses cartes ». */
const measuresOf = (decisions: string): GridMeasure => ({
  label: 'Part de',
  options: [
    { id: 'decisions', label: decisions },
    { id: 'time', label: 'son temps de réflexion' },
  ],
})
const BID_MEASURES = measuresOf('ses enchères')
const CARD_MEASURES = measuresOf('ses cartes')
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

/**
 * What a grid says under one reading, then its first row as an example: the band it weighs
 * most in. `things` are the decisions counted, `verb` what the player does of them.
 */
function reading(what: 'bids' | 'cards', measure: TimeMeasure, things: string, verb: string): string {
  const said =
    measure === 'decisions'
      ? `Combien de ses ${things} il ${verb} dans chaque tranche de temps.`
      : 'Où part son temps de réflexion : une décision de 30 s pèse autant que dix de 3 s.'
  const [first] = series(what, measure)
  const top = first ? topBand(first.counts) : null
  if (!top) return said
  const share = `${top.share}\u00a0%`
  const band = categories[top.band]
  return measure === 'decisions'
    ? `${said} Exemple, ${first.name} : ${share} de ses ${things}, en ${band}.`
    : `${said} Exemple, ${first.name} : ${share} de son temps, sur des ${things} de ${band}.`
}
/**
 * The sentences of the two readings of each grid. Both are laid in the same place, one of
 * them out of sight: the text keeps the height of the longer one, and the switch under it
 * does not move when it is clicked.
 */
const READINGS: TimeMeasure[] = ['decisions', 'time']
const callReadings = computed(() =>
  READINGS.map((m) => ({ id: m, text: reading('bids', m, 'enchères', 'annonce') })),
)
const cardReadings = computed(() =>
  READINGS.map((m) => ({ id: m, text: reading('cards', m, 'cartes', 'joue') })),
)
const countLabel = (measure: TimeMeasure) => (n: number) =>
  measure === 'time' ? seconds(Math.round(n * 10) / 10) : decisions(n)
</script>

<template>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Temps pour annoncer"
      help="reflexion"
    />
    <p class="mb-2 grid text-[13px] text-sage lg:text-xs">
      <span
        v-for="r in callReadings"
        :key="r.id"
        class="[grid-area:1/1]"
        :class="{ invisible: r.id !== bidMeasure }"
        :aria-hidden="r.id !== bidMeasure"
        >{{ r.text }} La coinche, hors tour, n'y est pas.</span
      >
    </p>
    <DistributionGrid
      v-model:measure="bidMeasure"
      :series="calls"
      :categories="categories"
      :measures="BID_MEASURES"
      :count-label="countLabel(bidMeasure)"
      :share="bidMeasure === 'time' ? 'de son temps pour annoncer' : 'de ses enchères'"
      :summary-heads="summaryHeads"
      category-width="3.6rem"
      empty="Aucun temps mesuré pour l'instant."
    />
  </section>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Temps pour jouer"
      help="reflexion"
    />
    <p class="mb-2 grid text-[13px] text-sage lg:text-xs">
      <span
        v-for="r in cardReadings"
        :key="r.id"
        class="[grid-area:1/1]"
        :class="{ invisible: r.id !== cardMeasure }"
        :aria-hidden="r.id !== cardMeasure"
        >{{ r.text }} La dernière carte, jouée d'office, n'y est pas.</span
      >
    </p>
    <DistributionGrid
      v-model:measure="cardMeasure"
      :series="cards"
      :categories="categories"
      :measures="CARD_MEASURES"
      :count-label="countLabel(cardMeasure)"
      :share="cardMeasure === 'time' ? 'de son temps pour jouer' : 'de ses cartes'"
      :summary-heads="summaryHeads"
      category-width="3.6rem"
      empty="Aucun temps mesuré pour l'instant."
    />
  </section>
</template>
