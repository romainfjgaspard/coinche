<script setup lang="ts">
/**
 * How high each one goes, for the duos (under their table) and for the players (first in the
 * Enchères tab), in two blocks drawn alike (`TierBars.vue`):
 *
 * - how high each one climbs: its contracts by tier, made or failed; for the players, inside
 *   what they announced there, with their average announcement and how often they pass;
 * - how high each one coinches: its coinches by tier of the opposing contract, won when the
 *   contract fails, with everything else about coinches: the surcoinches laid, and how many
 *   of its own contracts the opponents coinched.
 *
 * Rows follow the order of the ranking table. Phone and computer.
 */
import { computed } from 'vue'
import type { Archive } from '../game/archive'
import { SHADE_HUES } from '../game/gridShade'
import { BID_CATEGORIES, BID_LEVELS, averageBidOf } from '../game/statsBidding'
import { globalCalls, playersOf, tierGrids } from '../game/statsGlobal'
import { colorsOf } from '../composables/playerColors'
import StatsTitle from './StatsTitle.vue'
import TierBars, { type TierBarsRow, type TierFigure, type TierHead } from './TierBars.vue'
import { unloggedNote } from './statsHelp'

const props = defineProps<{
  archives: Archive[]
  kind: 'duo' | 'player'
  /** The rows of the ranking table, in its order */
  rows: { key: string; name: string }[]
  phone?: boolean
}>()

/** The duos' blocks sit under their table, with its large titles; the players' ones open a tab. */
const titleClass = computed(() =>
  props.kind === 'duo'
    ? ['mb-1 font-display text-xl', props.phone ? 'mt-6' : 'mt-9 font-normal']
    : 'mt-5 text-[15px] font-semibold',
)

const grids = computed(() => tierGrids(props.archives, props.kind))
const calls = computed(() => globalCalls(props.archives))
const colors = computed(() => colorsOf(playersOf(props.archives)))

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}\u00a0%` : '—')
const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`
const NONE = BID_LEVELS.map(() => 0)

const contractHeads: TierHead[] = [
  { label: 'PRIS', title: 'contrats pris' },
  { label: 'RÉUSSIS', title: 'part des contrats réussis' },
]
const callHeads: TierHead[] = [
  {
    label: 'ANNONCE MOY.',
    title: 'son annonce moyenne, sur les paliers chiffrés (capots et générales à part)',
    phone: 'annonce moyenne',
  },
  { label: 'PASSE', title: 'part de ses prises de parole où il a passé', phone: 'passe' },
]
const climb = computed<TierBarsRow[]>(() =>
  props.rows.flatMap((r) => {
    const c = grids.value.climb.get(r.key)
    const spoken = props.kind === 'player' ? calls.value.get(r.key) : undefined
    const won = c?.wins ?? NONE
    const lost = c?.losses ?? NONE
    const n = sum(won) + sum(lost)
    const said = spoken && BID_LEVELS.map((k) => spoken[k] ?? 0)
    if (!n && !sum(said ?? [])) return []
    const turns = BID_CATEGORIES.reduce((s, k) => s + (spoken?.[k] ?? 0), 0)
    const average = spoken ? averageBidOf(spoken) : null
    const after: TierFigure[] = [
      { text: average === null ? '—' : String(Math.round(average)), tip: 'annonce moyenne entre 80 et 170' },
      {
        text: pct(spoken?.pass ?? 0, turns),
        tip: `${plural(spoken?.pass ?? 0, 'passe', 'passes')} sur ${plural(turns, 'prise de parole', 'prises de parole')}`,
      },
    ]
    return [
      {
        id: r.key,
        name: r.name,
        ...(props.kind === 'player' ? { color: colors.value[r.key], said } : {}),
        won,
        lost,
        before: [
          { text: String(n), tip: plural(n, 'contrat pris', 'contrats pris') },
          {
            text: pct(sum(won), n),
            tip: `${plural(sum(won), 'contrat réussi', 'contrats réussis')} sur ${n}`,
          },
        ],
        after: props.kind === 'player' ? after : [],
      },
    ]
  }),
)

const coincheHeads: TierHead[] = [
  { label: 'POSÉES', title: 'coinches posées, hors coinches de désespoir' },
  { label: 'GAGNÉES', title: 'part des coinches gagnées : le contrat a chuté' },
]
const returnHeads: TierHead[] = [
  {
    label: 'SURCOINCHES',
    title: 'surcoinches gagnées / posées, en retour d’une coinche adverse',
    phone: 'surcoinches gagnées',
  },
  {
    label: 'SE FAIT COINCHER',
    title: 'ses contrats que l’adversaire a coinchés',
    phone: 'se fait coincher',
  },
]
const coinches = computed<TierBarsRow[]>(() =>
  props.rows.flatMap((r) => {
    const t = grids.value.coinches.get(r.key)
    const c = grids.value.climb.get(r.key)
    const won = t?.wins ?? NONE
    const lost = t?.losses ?? NONE
    const n = sum(won) + sum(lost)
    if (!n && !c?.coinched && !c?.surcoinches) return []
    return [
      {
        id: r.key,
        name: r.name,
        ...(props.kind === 'player' ? { color: colors.value[r.key] } : {}),
        won,
        lost,
        before: [
          { text: String(n), tip: plural(n, 'coinche posée', 'coinches posées') },
          {
            text: pct(sum(won), n),
            tip: `${plural(sum(won), 'coinche gagnée', 'coinches gagnées')} sur ${n}`,
          },
        ],
        after: [
          {
            text: c?.surcoinches ? `${c.surcoinchesWon}/${c.surcoinches}` : '—',
            tip: c?.surcoinches
              ? `${plural(c.surcoinchesWon, 'surcoinche gagnée', 'surcoinches gagnées')} (le contrat a tenu) sur ${c.surcoinches}`
              : 'aucune surcoinche',
          },
          {
            text: c?.loggedTakes ? pct(c.coinched, c.loggedTakes) : '—',
            tip: c?.coinched
              ? `${plural(c.coinched, 'contrat coinché', 'contrats coinchés')} par l’adversaire sur ${c.loggedTakes}, ${plural(c.coinchedMade, 'réussi', 'réussis')} quand même`
              : 'aucun contrat coinché',
          },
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
      À chaque palier, les contrats {{ kind === 'duo' ? 'pris' : "qu'il prend" }} :
      <b class="font-semibold" :style="{ color: SHADE_HUES.green }">vert</b> réussis,
      <b class="font-semibold" :style="{ color: SHADE_HUES.red }">rouge</b> chutés. Dessous, la part réussie :
      là où le rouge prend le dessus, {{ kind === 'duo' ? 'on' : 'il' }} monte trop haut.
      <template v-if="kind === 'player'"
        >«&nbsp;Avec les annonces&nbsp;» ajoute en <b class="font-semibold text-mist">gris</b> tout ce qu'il
        annonce.</template
      >
    </p>
    <TierBars
      :rows="climb"
      :before-heads="contractHeads"
      :after-heads="kind === 'player' ? callHeads : []"
      :words="{ played: 'contrats', won: 'réussis', lost: 'chutés' }"
      :phone="phone"
      :low="kind === 'duo'"
      empty="Aucun contrat pour l'instant."
    />
  </section>

  <section>
    <StatsTitle :class="titleClass" title="Jusqu'où on coinche" help="tiersCoinche" />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Au palier du contrat adverse :
      <b class="font-semibold" :style="{ color: SHADE_HUES.green }">vert</b> coinches gagnées (le contrat a
      chuté), <b class="font-semibold" :style="{ color: SHADE_HUES.red }">rouge</b> perdues. Dessous, la part
      gagnée. Les coinches de désespoir n'y sont pas.
      <template v-if="unlogged">{{ unlogged }}</template>
    </p>
    <TierBars
      :rows="coinches"
      :before-heads="coincheHeads"
      :after-heads="returnHeads"
      :words="{ played: 'coinches', won: 'gagnées', lost: 'perdues' }"
      :phone="phone"
      low
      empty="Aucune coinche pour l'instant."
    />
  </section>
</template>
