<script setup lang="ts">
/**
 * Under the table of the duos or of the players, two grids of the same kind:
 *
 * - how high each one climbs: its contracts by tier (80 to 170, capot, générale), made or
 *   failed, ending with its stars, how many of its contracts the opponents coinched, and
 *   the surcoinches its players laid, each one counted in the name of who laid it;
 * - how high each one coinches: its coinches by tier of the opposing contract, won when
 *   the contract fails. On a computer it keeps the room of the count columns of the grid
 *   above, so that the tiers of both fall one under the other.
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
import { unloggedNote } from './statsHelp'

const props = defineProps<{
  archives: Archive[]
  kind: 'duo' | 'player'
  /** The rows of the table above, in its order */
  rows: { key: string; name: string; line: Line }[]
  phone?: boolean
}>()

const GOLD = '#d9a441'
const DIM = '#6f8f82'

/**
 * The duos' grids open the Duos tab, under its table, with its large titles; the players'
 * grids open the Enchères tab, titled like its other blocks.
 */
const titleClass = computed(() =>
  props.kind === 'duo'
    ? ['mb-1 font-display text-xl', props.phone ? 'mt-6' : 'mt-9 font-normal']
    : 'mt-5 text-[15px] font-semibold lg:text-[15px]',
)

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
  { label: 'COINCHÉS', title: 'les contrats pris que l’adversaire a coinchés' },
  { label: 'SURCOINCHÉS', title: 'les surcoinches posées en retour d’une coinche adverse' },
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
        text: c.loggedTakes ? String(c.coinched) : '—',
        tip: !c.loggedTakes
          ? 'aucun contrat dont on a le résumé des donnes'
          : c.coinched
            ? `${plural(c.coinched, 'contrat coinché', 'contrats coinchés')} par l’adversaire, ${plural(c.coinchedMade, 'réussi', 'réussis')} quand même`
            : 'aucun contrat coinché par l’adversaire',
      },
      {
        text: c.loggedTakes ? String(c.surcoinches) : '—',
        tip: c.surcoinches
          ? `${plural(c.surcoinches, 'surcoinche posée', 'surcoinches posées')} en retour d’une coinche, ${plural(c.surcoinchesWon, 'gagnée', 'gagnées')} : le contrat a tenu`
          : 'aucun contrat surcoinché',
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

const unlogged = computed(() => unloggedNote(grids.value.unlogged))
</script>

<template>
  <section>
    <StatsTitle
      :class="titleClass"
      :title="`Jusqu'où ${kind === 'duo' ? 'chaque duo' : 'chacun'} peut monter`"
      :help="kind === 'duo' ? 'tiersDuo' : 'tiersPlayer'"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      En % de tous ses contrats : la ligne fait 100 %. Réussis et chutés gardent cette base : ensemble, ils
      font tous. En bout de ligne, COINCHÉS compte les contrats que l'adversaire a coinchés, SURCOINCHÉS les
      surcoinches posées en retour.
      <template v-if="unlogged">Coinchés et surcoinchés : {{ unlogged }}</template>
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
    <StatsTitle :class="titleClass" title="Jusqu'où on coinche" help="tiersCoinche" />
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
      :reserve-trailing="phone ? 0 : climbTrailing.length"
      empty="Aucune coinche pour l'instant."
    />
  </section>
</template>
