<script setup lang="ts">
/**
 * Under the table of the duos or of the players, two grids of the same kind:
 *
 * - how high each one climbs: its contracts by tier (80 to 170, capot, générale), made or
 *   failed, ending with its stars, its contracts coinched by the opponents and its
 *   surcoinches;
 * - how high each one coinches: its coinches by tier of the opposing contract, won when
 *   the contract fails.
 *
 * Rows follow the order of the table above. Phone and computer.
 */
import { computed } from 'vue'
import type { Archive } from '../game/archive'
import { BID_LABEL, BID_LEVELS } from '../game/statsBidding'
import { type Line, type TierCounts, playersOf, tierGrids } from '../game/statsGlobal'
import { colorsOf } from '../composables/playerColors'
import DistributionGrid, { type GridHead, type GridSeries, type GridText } from './DistributionGrid.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  archives: Archive[]
  kind: 'duo' | 'player'
  /** The rows of the table above, in its order */
  rows: { key: string; name: string; line: Line }[]
  phone?: boolean
}>()

const GOLD = '#d9a441'
const DIM = '#6f8f82'

const grids = computed(() => tierGrids(props.archives, props.kind))
const colors = computed(() => colorsOf(playersOf(props.archives)))
const categories = BID_LEVELS.map((c) => BID_LABEL[c])

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}\u00a0%` : '—')
const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`
const countsOf = (t: TierCounts): number[] => t.wins.map((w, i) => w + t.losses[i])

function rowOf(r: { key: string; name: string }, t: TierCounts) {
  return {
    id: r.key,
    name: r.name,
    ...(props.kind === 'player' ? { color: colors.value[r.key] } : {}),
    counts: countsOf(t),
    wins: t.wins,
  }
}

const climbHeads: GridHead[] = [
  { label: 'PRIS', title: 'contrats pris' },
  { label: 'RÉUSSIS', title: 'part des contrats réussis' },
]
const climbTrailing = computed<GridHead[]>(() => [
  {
    label: '★',
    title:
      props.kind === 'duo'
        ? 'étoiles de la honte : capots faits sans les avoir annoncés, une par capot de l’équipe'
        : 'étoiles de la honte : capots faits sans les avoir annoncés',
  },
  { label: 'COINCHÉS', title: 'ses contrats coinchés par l’adversaire, sur tous ses contrats' },
  { label: 'SURCOINCHES', title: 'surcoinches gagnées / tentées' },
])

const climb = computed<GridSeries[]>(() =>
  props.rows.flatMap((r) => {
    const c = grids.value.climb.get(r.key)
    if (!c) return []
    const n = sum(countsOf(c))
    if (!n) return []
    const made = sum(c.wins)
    const stars = r.line.shameStars
    const trailing: GridText[] = [
      {
        text: String(stars),
        ink: stars ? GOLD : DIM,
        tip: `${plural(stars, 'étoile', 'étoiles')} de la honte : ${plural(stars, 'capot fait', 'capots faits')} sans l’avoir annoncé`,
      },
      {
        text: c.loggedTakes ? `${c.coinched}/${c.loggedTakes}` : '—',
        tip: c.loggedTakes
          ? `${plural(c.coinched, 'contrat coinché', 'contrats coinchés')} par l’adversaire sur ${c.loggedTakes}, ${plural(c.coinchedMade, 'réussi', 'réussis')} quand même`
          : 'aucun contrat dont on a le résumé des donnes',
      },
      {
        text: c.surcoinches ? `${c.surcoinchesWon}/${c.surcoinches}` : '—',
        tip: c.surcoinches
          ? `${plural(c.surcoinchesWon, 'surcoinche gagnée', 'surcoinches gagnées')} sur ${c.surcoinches} ${c.surcoinches > 1 ? 'tentées' : 'tentée'}`
          : 'aucune surcoinche',
      },
    ]
    return [
      {
        ...rowOf(r, c),
        summary: [
          { text: String(n), tip: plural(n, 'contrat pris', 'contrats pris') },
          { text: pct(made, n), tip: `${plural(made, 'contrat réussi', 'contrats réussis')} sur ${n}` },
        ],
        trailing,
      },
    ]
  }),
)

const coincheHeads: GridHead[] = [
  { label: 'POSÉES', title: 'coinches posées, hors coinches de désespoir' },
  { label: 'GAGNÉES', title: 'part des coinches gagnées : le contrat a chuté' },
]
const coinches = computed<GridSeries[]>(() =>
  props.rows.flatMap((r) => {
    const c = grids.value.coinches.get(r.key)
    const n = c ? sum(countsOf(c)) : 0
    if (!c || !n) return []
    const won = sum(c.wins)
    return [
      {
        ...rowOf(r, c),
        summary: [
          { text: String(n), tip: plural(n, 'coinche posée', 'coinches posées') },
          { text: pct(won, n), tip: `${plural(won, 'coinche gagnée', 'coinches gagnées')} sur ${n}` },
        ],
      },
    ]
  }),
)

const unlogged = computed(() => {
  const n = grids.value.unlogged
  return n
    ? `${plural(n, 'partie', 'parties')} sans le résumé des donnes (jouées avant le 16/11/2026 et pas encore recalculées) ${n > 1 ? 'n’y sont' : 'n’y est'} pas.`
    : ''
})
</script>

<template>
  <section>
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      :title="`Jusqu'où ${kind === 'duo' ? 'chaque duo' : 'chacun'} peut monter`"
      :help="kind === 'duo' ? 'tiersDuo' : 'tiersPlayer'"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      En % de tous ses contrats : la ligne fait 100 %. Réussis et chutés gardent cette base : ensemble, ils
      font tous.
      <template v-if="unlogged">Coinchés et surcoinches : {{ unlogged }}</template>
    </p>
    <DistributionGrid
      :series="climb"
      :categories="categories"
      share="de ses contrats"
      :outcome="{ label: 'Contrats', options: ['tous', 'réussis', 'chutés'], rate: 'Réussis à ce palier' }"
      :summary-heads="climbHeads"
      :trailing-heads="climbTrailing"
      empty="Aucun contrat pour l'instant."
    />
  </section>

  <section>
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      title="Jusqu'où on coinche"
      help="tiersCoinche"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Le palier du contrat adverse coinché, en part de toutes ses coinches. Une coinche est gagnée quand le
      contrat chute ; les coinches de désespoir n'y sont pas.
      <template v-if="unlogged">{{ unlogged }}</template>
    </p>
    <DistributionGrid
      :series="coinches"
      :categories="categories"
      share="de ses coinches"
      :outcome="{ label: 'Coinches', options: ['toutes', 'gagnées', 'perdues'], rate: 'Gagnées à ce palier' }"
      :summary-heads="coincheHeads"
      empty="Aucune coinche pour l'instant."
    />
  </section>
</template>
