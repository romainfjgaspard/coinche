<script setup lang="ts">
/**
 * Les temps de réflexion en distribution : un tableau coloré pour annoncer, un pour jouer
 * une carte, une ligne par joueur et sa moyenne en fin de ligne. Les pauses n'y sont pas.
 */
import { computed } from 'vue'
import type { PlayerId } from '../game/players'
import { TIME_BOUNDS, type Times, histogram, timeLabel, averageOf } from '../game/statsBidding'
import { nameOf } from '../stores/roster'
import DistributionGrid, { type GridSeries } from './DistributionGrid.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  players: PlayerId[]
  colors: Record<PlayerId, string>
  times: Map<PlayerId, Times>
}>()

const categories = histogram([], TIME_BOUNDS, timeLabel).map((t) => `${t.label} s`)
const seconds = (v: number | null): string =>
  v === null ? '—' : `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

function series(what: 'bids' | 'cards'): GridSeries[] {
  return props.players
    .filter((p) => (props.times.get(p)?.[what].length ?? 0) > 0)
    .map((p) => {
      const v = props.times.get(p)![what]
      const avg = averageOf(v)
      return {
        id: p,
        name: nameOf(p),
        color: props.colors[p],
        counts: histogram(v, TIME_BOUNDS, timeLabel).map((t) => t.count),
        note: `moy. ${seconds(avg)}`,
      }
    })
}
const calls = computed(() => series('bids'))
const cards = computed(() => series('cards'))
</script>

<template>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Temps pour annoncer"
      help="reflexion"
    />
    <p class="mb-2 text-[13px] lg:text-xs text-sage">
      Part de ses enchères selon le temps pris ; la coinche, hors tour, n'y est pas.
    </p>
    <DistributionGrid
      :series="calls"
      :categories="categories"
      share="de ses enchères"
      empty="Aucun temps mesuré pour l'instant."
    />
  </section>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Temps pour jouer"
      help="reflexion"
    />
    <p class="mb-2 text-[13px] lg:text-xs text-sage">
      Part de ses cartes selon le temps pris ; la dernière carte, jouée d'office, n'y est pas.
    </p>
    <DistributionGrid
      :series="cards"
      :categories="categories"
      share="de ses cartes"
      empty="Aucun temps mesuré pour l'instant."
    />
  </section>
</template>
