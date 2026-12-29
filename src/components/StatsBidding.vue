<script setup lang="ts">
/**
 * The bidding of each player in one game, drawn as over all the games (`TierBars.vue`): a
 * card per player, his contracts tier by tier (80 to 170, capot, générale), made or failed,
 * inside everything he announced there. The head of the card carries his average bid, how
 * often he passed, and the coinches and surcoinches he laid.
 *
 * A game counts a handful of contracts: the announcements are shown from the start.
 *
 * The takes at the opening and in support are `StatsSituations`; the same subject over all
 * the games is `StatsClimb`.
 */
import { computed } from 'vue'
import { SHADE_HUES } from '../game/gridShade'
import type { PlayerId } from '../game/players'
import { BID_CATEGORIES, BID_LEVELS, type BidDistribution, averageBidOf } from '../game/statsBidding'
import { type BiddingLine, type TierCounts, emptyBiddingLine, emptyTiers } from '../game/statsBids'
import { nameOf } from '../stores/roster'
import StatsTitle from './StatsTitle.vue'
import TierBars, { type TierBarsRow } from './TierBars.vue'

const props = defineProps<{
  players: PlayerId[]
  colors: Record<PlayerId, string>
  calls: Map<PlayerId, BidDistribution>
  /** The contracts each one took, tier by tier */
  takes: Map<PlayerId, TierCounts>
  bidding: Map<PlayerId, BiddingLine>
  phone?: boolean
}>()

const total = (r: BidDistribution): number => BID_CATEGORIES.reduce((s, c) => s + (r[c] ?? 0), 0)
const numbered = (r: BidDistribution): number => BID_LEVELS.reduce((s, c) => s + (r[c] ?? 0), 0)
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}\u00a0%` : '—')
const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`

const rows = computed<TierBarsRow[]>(() =>
  props.players
    .filter((p) => numbered(props.calls.get(p) ?? {}) > 0 || props.takes.has(p))
    .map((p) => {
      const r = props.calls.get(p) ?? {}
      const avg = averageBidOf(r)
      const n = numbered(r)
      const taken = props.takes.get(p) ?? emptyTiers()
      const b = props.bidding.get(p) ?? emptyBiddingLine()
      return {
        id: p,
        name: nameOf(p),
        color: props.colors[p],
        said: BID_LEVELS.map((c) => r[c] ?? 0),
        won: taken.wins,
        lost: taken.losses,
        figures: [
          {
            label: 'annonce moyenne',
            text: avg === null ? '—' : String(Math.round(avg)),
            tip:
              avg === null
                ? 'aucune annonce entre 80 et 170'
                : `annonce moyenne entre 80 et 170 ; ${plural(n, 'annonce chiffrée', 'annonces chiffrées')} en tout`,
          },
          {
            label: 'passe',
            text: pct(r.pass ?? 0, total(r)),
            tip: `${plural(r.pass ?? 0, 'passe', 'passes')} sur ${plural(total(r), 'prise de parole', 'prises de parole')}`,
          },
          {
            label: 'coinches',
            text: b.coinches ? `${b.coinchesWon}/${b.coinches}` : '0',
            tip: b.coinches
              ? `${plural(b.coinchesWon, 'coinche gagnée', 'coinches gagnées')} (le contrat a chuté) sur ${b.coinches} ${b.coinches > 1 ? 'posées' : 'posée'}`
              : 'aucune coinche, hors coinches de désespoir',
          },
          {
            label: 'surcoinches',
            text: b.surcoinches ? `${b.surcoinchesWon}/${b.surcoinches}` : '0',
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
      title="Les contrats, palier par palier"
      help="repartition"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      À chaque palier, les contrats qu'il prend :
      <b class="font-semibold" :style="{ color: SHADE_HUES.green }">vert</b> réussis,
      <b class="font-semibold" :style="{ color: SHADE_HUES.red }">rouge</b> chutés, la part réussie au-dessus.
      En <b class="font-semibold text-mist">gris</b>, tout ce qu'il annonce à ce palier, pas seulement son
      annonce finale.
    </p>
    <TierBars
      :rows="rows"
      :words="{ played: 'contrats', one: 'contrat', none: 'aucun contrat', won: 'réussis', lost: 'chutés' }"
      :phone="phone"
      open-with-said
      empty="Aucune annonce pour l'instant."
    />
  </section>
</template>
