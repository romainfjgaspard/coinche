<script setup lang="ts">
/**
 * The bidding of each player, for the game in progress and for all games:
 *
 * - the spread of his announcements, a coloured grid (one row per player, 80 to 170, capot,
 *   générale), with the pass and the average bid as summary columns, and the coinches and
 *   surcoinches he laid at the end of the row;
 *
 * Coinches and surcoinches come from the deal summaries (`statsBids.ts`): `unlogged` says
 * how many games had none. The takes at the opening and in support are `StatsSituations`.
 */
import { computed, ref } from 'vue'
import type { PlayerId } from '../game/players'
import {
  BID_CATEGORIES,
  BID_LABEL,
  BID_LEVELS,
  type BidDistribution,
  averageBidOf,
} from '../game/statsBidding'
import { type BiddingLine, emptyBiddingLine } from '../game/statsBids'
import { nameOf } from '../stores/roster'
import DistributionGrid, { type GridHead, type GridSeries } from './DistributionGrid.vue'
import StatsTitle from './StatsTitle.vue'
import { unloggedNote } from './statsHelp'

const props = withDefaults(
  defineProps<{
    players: PlayerId[]
    colors: Record<PlayerId, string>
    calls: Map<PlayerId, BidDistribution>
    bidding: Map<PlayerId, BiddingLine>
    /** Games without a deal summary, left out of the coinches */
    unlogged?: number
    /**
     * The count columns of the grids above it (all games, on a computer), so that its tiers
     * fall under theirs; none by default.
     */
    alignTrailing?: number
  }>(),
  { unlogged: 0, alignTrailing: 0 },
)

const detail = ref(false)

const total = (r: BidDistribution): number => BID_CATEGORIES.reduce((s, c) => s + (r[c] ?? 0), 0)
const numbered = (r: BidDistribution): number => BID_LEVELS.reduce((s, c) => s + (r[c] ?? 0), 0)
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}\u00a0%` : '—')
const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`
const note = computed(() => unloggedNote(props.unlogged))

const summaryHeads: GridHead[] = [
  { label: 'PASSE', title: 'part de ses prises de parole où il a passé' },
  { label: 'MOY.', title: 'son annonce moyenne, sur les paliers chiffrés (capots et générales à part)' },
]
const trailingHeads: GridHead[] = [
  { label: 'COINCHES', title: 'coinches gagnées / posées, hors coinches de désespoir' },
  { label: 'SURCOINCHES', title: 'surcoinches gagnées / posées' },
]

const series = computed<GridSeries[]>(() =>
  props.players
    .filter((p) => numbered(props.calls.get(p) ?? {}) > 0)
    .map((p) => {
      const r = props.calls.get(p)!
      const avg = averageBidOf(r)
      const n = numbered(r)
      const b = props.bidding.get(p) ?? emptyBiddingLine()
      return {
        id: p,
        name: nameOf(p),
        color: props.colors[p],
        counts: BID_LEVELS.map((c) => r[c] ?? 0),
        summary: [
          {
            text: pct(r.pass ?? 0, total(r)),
            tip: `${plural(r.pass ?? 0, 'passe', 'passes')} sur ${plural(total(r), 'prise de parole', 'prises de parole')}`,
          },
          {
            text: avg === null ? '—' : String(Math.round(avg)),
            tip:
              avg === null
                ? 'aucune annonce entre 80 et 170'
                : `annonce moyenne entre 80 et 170 ; ${plural(n, 'annonce chiffrée', 'annonces chiffrées')} en tout`,
          },
        ],
        trailing: [
          {
            text: b.coinches ? `${b.coinchesWon}/${b.coinches}` : '—',
            tip: b.coinches
              ? `${plural(b.coinchesWon, 'coinche gagnée', 'coinches gagnées')} (le contrat a chuté) sur ${b.coinches} ${b.coinches > 1 ? 'posées' : 'posée'}`
              : 'aucune coinche, hors coinches de désespoir',
          },
          {
            text: b.surcoinches ? `${b.surcoinchesWon}/${b.surcoinches}` : '—',
            tip: b.surcoinches
              ? `${plural(b.surcoinchesWon, 'surcoinche gagnée', 'surcoinches gagnées')} (le contrat a tenu) sur ${b.surcoinches} ${b.surcoinches > 1 ? 'posées' : 'posée'}`
              : 'aucune surcoinche',
          },
        ],
      }
    }),
)
</script>

<template>
  <section>
    <StatsTitle
      class="mt-5 text-[15px] font-semibold lg:text-[15px]"
      title="Répartition des annonces"
      help="repartition"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Chaque prise de parole, pas seulement l'annonce finale, en % de ses annonces chiffrées : la ligne fait
      100 %. La passe et l'annonce moyenne d'abord, les coinches et surcoinches posées (gagnées / posées) en
      bout de ligne.
      <template v-if="note">Coinches et surcoinches : {{ note }}</template>
    </p>
    <DistributionGrid
      :series="series"
      :categories="BID_LEVELS.map((c) => BID_LABEL[c])"
      share="de ses annonces chiffrées"
      :summary-heads="summaryHeads"
      :trailing-heads="trailingHeads"
      :reserve-trailing="alignTrailing"
      empty="Aucune annonce pour l'instant."
    />
    <button
      v-if="series.length"
      type="button"
      class="mt-2 cursor-pointer text-[13px] text-sage underline underline-offset-4 hover:text-mist lg:text-xs"
      @click="detail = !detail"
    >
      {{ detail ? 'Masquer le détail' : 'Voir le détail ▼' }}
    </button>
    <div v-if="detail" class="mt-2 overflow-x-auto">
      <table class="w-full border-collapse text-[13px] tabular-nums lg:text-xs">
        <thead>
          <tr class="text-sage">
            <th class="pr-2 pb-1 text-left font-semibold">Joueur</th>
            <th v-for="c in BID_CATEGORIES" :key="c" class="px-1 pb-1 text-right font-semibold">
              {{ BID_LABEL[c] }}
            </th>
            <th class="pb-1 pl-2 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in players.filter((j) => calls.get(j))" :key="p" class="border-t border-white/8">
            <td class="py-1 pr-2 font-semibold whitespace-nowrap" :style="{ color: colors[p] }">
              {{ nameOf(p) }}
            </td>
            <td v-for="c in BID_CATEGORIES" :key="c" class="px-1 py-1 text-right text-mist">
              {{ calls.get(p)![c] ?? '' }}
            </td>
            <td class="py-1 pl-2 text-right font-semibold">{{ total(calls.get(p)!) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
