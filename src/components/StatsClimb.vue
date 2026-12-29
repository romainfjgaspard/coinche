<script setup lang="ts">
/**
 * How high each one goes, for the duos and for the players, right under the table of each,
 * in two blocks drawn alike (`TierBars.vue`):
 *
 * - how high each one climbs: its contracts by tier, made or failed; for the players, inside
 *   what they announced there, with their average announcement and how often they pass;
 * - how high each one coinches: its coinches by tier of the opposing contract, won when the
 *   contract fails, with everything else about coinches: the surcoinches laid, and how many
 *   of its own contracts the opponents coinched.
 *
 * Rows follow the order of the ranking table, and both blocks draw the same cards: whoever
 * is among the contracts is among the coinches too, with or without a coinche, so that each
 * one is found at the same place in both. Phone and computer.
 */
import { computed } from 'vue'
import type { Archive } from '../game/archive'
import { SHADE_HUES } from '../game/gridShade'
import { BID_CATEGORIES, BID_LEVELS, averageBidOf } from '../game/statsBidding'
import { globalCalls, playersOf, tierGrids } from '../game/statsGlobal'
import { colorsOf } from '../composables/playerColors'
import StatsTitle from './StatsTitle.vue'
import TierBars, { type TierBarsRow, type TierFigure } from './TierBars.vue'
import { unloggedNote } from './statsHelp'

const props = defineProps<{
  archives: Archive[]
  kind: 'duo' | 'player'
  /** The rows of the ranking table, in its order */
  rows: { key: string; name: string }[]
  phone?: boolean
}>()

const grids = computed(() => tierGrids(props.archives, props.kind))
const calls = computed(() => globalCalls(props.archives))
const colors = computed(() => colorsOf(playersOf(props.archives)))

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}\u00a0%` : '—')
const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`
const NONE = BID_LEVELS.map(() => 0)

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
    const figures: TierFigure[] = [
      {
        label: 'annonce moyenne',
        text: average === null ? '—' : String(Math.round(average)),
        tip: 'son annonce moyenne, sur les paliers chiffrés (capots et générales à part)',
      },
      {
        label: 'passe',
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
        figures: props.kind === 'player' ? figures : [],
      },
    ]
  }),
)

/** Whoever has a card among the contracts has one among the coinches, even without any. */
const drawn = computed(() => new Set(climb.value.map((r) => r.id)))

const coinches = computed<TierBarsRow[]>(() =>
  props.rows.flatMap((r) => {
    const t = grids.value.coinches.get(r.key)
    const c = grids.value.climb.get(r.key)
    const won = t?.wins ?? NONE
    const lost = t?.losses ?? NONE
    const n = sum(won) + sum(lost)
    if (!n && !drawn.value.has(r.key)) return []
    return [
      {
        id: r.key,
        name: r.name,
        ...(props.kind === 'player' ? { color: colors.value[r.key] } : {}),
        won,
        lost,
        figures: [
          {
            label: 'surcoinches gagnées',
            text: c?.surcoinches ? `${c.surcoinchesWon}/${c.surcoinches}` : '—',
            tip: c?.surcoinches
              ? `${plural(c.surcoinchesWon, 'surcoinche gagnée', 'surcoinches gagnées')} (le contrat a tenu) sur ${c.surcoinches}`
              : 'aucune surcoinche',
          },
          {
            label: 'se fait coincher',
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
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      title="Les contrats, palier par palier"
      :help="kind === 'duo' ? 'tiersDuo' : 'tiersPlayer'"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      À chaque palier, les contrats {{ kind === 'duo' ? 'pris' : "qu'il prend" }} :
      <b class="font-semibold" :style="{ color: SHADE_HUES.green }">vert</b> réussis,
      <b class="font-semibold" :style="{ color: SHADE_HUES.red }">rouge</b> chutés. Au-dessus, la part réussie
      : là où le rouge prend le dessus, {{ kind === 'duo' ? 'on' : 'il' }} monte trop haut.
      <template v-if="kind === 'player'"
        >«&nbsp;Avec les annonces&nbsp;» ajoute en <b class="font-semibold text-mist">gris</b> tout ce qu'il
        annonce.</template
      >
    </p>
    <TierBars
      :rows="climb"
      :words="{ played: 'contrats', one: 'contrat', none: 'aucun contrat', won: 'réussis', lost: 'chutés' }"
      :phone="phone"
      empty="Aucun contrat pour l'instant."
    />
  </section>

  <section>
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      title="Les coinches, palier par palier"
      help="tiersCoinche"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Au palier du contrat adverse :
      <b class="font-semibold" :style="{ color: SHADE_HUES.green }">vert</b> coinches gagnées (le contrat a
      chuté), <b class="font-semibold" :style="{ color: SHADE_HUES.red }">rouge</b> perdues. Au-dessus, la
      part gagnée. Les coinches de désespoir n'y sont pas.
      <template v-if="unlogged">{{ unlogged }}</template>
    </p>
    <TierBars
      :rows="coinches"
      :words="{
        played: 'coinches',
        one: 'coinche',
        none: 'aucune coinche',
        won: 'gagnées',
        lost: 'perdues',
      }"
      :phone="phone"
      empty="Aucune coinche pour l'instant."
    />
  </section>
</template>
