<script setup lang="ts">
/**
 * The bidding of each player, for the game in progress and for all games:
 *
 * - the spread of his announcements, a coloured grid (one row per player, 80 to 170, capot,
 *   générale), with the pass and the average bid as summary columns, and the coinches and
 *   surcoinches he laid at the end of the row;
 * - opener or follower when his team has the contract, with the success of the contracts.
 *
 * Coinches, surcoinches and roles come from the deal summaries (`statsBids.ts`): `unlogged`
 * says how many games had none.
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
    /** Games without a deal summary, left out of the coinches and of the roles */
    unlogged?: number
  }>(),
  { unlogged: 0 },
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

const roleRows = computed(() =>
  props.players.flatMap((p) => {
    const b = props.bidding.get(p)
    if (!b || b.opener + b.follower === 0) return []
    const n = b.opener + b.follower
    return [
      {
        p,
        opener: {
          name: 'opener',
          count: b.opener,
          share: pct(b.opener, n),
          made: pct(b.openerMade, b.opener),
          of: `${b.openerMade}/${b.opener}`,
        },
        follower: {
          name: 'follower',
          count: b.follower,
          share: pct(b.follower, n),
          made: pct(b.followerMade, b.follower),
          of: `${b.followerMade}/${b.follower}`,
        },
      },
    ]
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

  <section class="lg:max-w-[760px]">
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Lanceur ou suiveur"
      help="roles"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Quand son équipe a le contrat : a-t-il lancé la couleur, ou monté sur celle de son partenaire ? Combien
      de fois, quelle part de ses contrats, et combien ont été réussis.
      <template v-if="note">{{ note }}</template>
    </p>
    <p v-if="!roleRows.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">
      Aucun contrat pour l'instant.
    </p>
    <table v-else class="w-full table-fixed border-collapse tabular-nums">
      <colgroup>
        <col class="w-[30%]" />
        <col />
        <col />
      </colgroup>
      <thead>
        <tr class="text-[13px] text-sage lg:text-xs">
          <th class="pb-1 text-left font-semibold">Joueur</th>
          <th class="pb-1 text-right font-semibold">
            Lanceur
            <span class="block text-[11px] font-normal text-dusk">part · réussis</span>
          </th>
          <th class="pb-1 text-right font-semibold">
            Suiveur
            <span class="block text-[11px] font-normal text-dusk">part · réussis</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in roleRows" :key="r.p" class="border-t border-white/8">
          <td class="py-1.5 text-[15px] font-semibold lg:text-[13px]" :style="{ color: colors[r.p] }">
            {{ nameOf(r.p) }}
          </td>
          <td v-for="role in [r.opener, r.follower]" :key="role.name" class="py-1.5 text-right">
            <span class="block text-[15px] lg:text-[13px]">
              {{ role.count }}
              <span class="text-[13px] text-dusk lg:text-[11px]">{{ role.count ? role.share : '' }}</span>
            </span>
            <span v-if="role.count" class="block text-[13px] text-mist lg:text-[11px]">
              {{ role.made }}<span class="max-lg:hidden"> réussis</span>
              <span class="text-dusk">&nbsp;({{ role.of }})</span>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
