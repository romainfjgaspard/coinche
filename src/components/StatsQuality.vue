<script setup lang="ts">
/**
 * "Qualité du jeu": the card-by-card analyses of the games of the selection, added up per
 * player. Each share is taken over the player's judged cards (forced ones left out), so that
 * a player with more games is not ranked higher for it. The section also runs the analysis
 * of the core team's games not analysed yet.
 */
import { computed, onMounted } from 'vue'
import type { Archive } from '../game/archive'
import { playerKey } from '../game/statsGlobal'
import { JUDGED_QUALITIES, accuracy, addTallies, judgedCards } from '../game/playQuality'
import { isCore } from '../composables/useArchiveFilter'
import { useBulkAnalysis } from '../composables/useBulkAnalysis'
import { useSession } from '../stores/session'
import { nameOf } from '../stores/roster'
import { QUALITY_COLOR, QUALITY_SYMBOL } from './qualityMarks'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{ archives: Archive[]; phone?: boolean }>()

const session = useSession()
const { summaries, loadSummaries, run, stop, running, progress, percent, failed, lastRun } = useBulkAnalysis()
onMounted(() => void loadSummaries())

/** The analysed games of the selection, and how many games it holds. */
const analysed = computed(() =>
  summaries.value ? props.archives.flatMap((a) => summaries.value!.get(a.code) ?? []) : [],
)
const rows = computed(() =>
  [
    ...addTallies(
      analysed.value.map((s) => s.players),
      playerKey,
    ),
  ]
    .map(([player, t]) => {
      const n = judgedCards(t)
      return {
        player,
        cards: n,
        shares: JUDGED_QUALITIES.map((q) => ({ q, share: n ? (100 * t[q]) / n : 0 })),
        accuracy: accuracy(t),
        lostPerCard: n ? t.oddsLost / n : 0,
      }
    })
    .filter((r) => r.cards > 0)
    .sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0)),
)

/** The core team's finished games without a summary: what the button analyses. */
const todo = computed(() =>
  summaries.value ? session.archives.filter((a) => isCore(a) && !summaries.value!.has(a.code)) : [],
)
function analyse(): void {
  void run(
    todo.value.map((a) => a.code),
    session.playerId ?? 'stats',
  )
}

const pct = (v: number): string => `${Math.round(v)}\u00a0%`
/** A category's share; on a phone without the unit, which the column headings make clear. */
const share = (v: number): string =>
  v === 0 ? '—' : v < 1 ? (props.phone ? '<1' : '<1\u00a0%') : props.phone ? String(Math.round(v)) : pct(v)
</script>

<template>
  <section>
    <StatsTitle
      class="font-display text-xl"
      :class="phone ? 'mt-6 mb-1' : 'mt-7 mb-[3px] font-normal'"
      title="Qualité du jeu"
      help="qualite"
    />
    <p class="text-sage" :class="phone ? 'mb-2 text-[13px]' : 'mb-2.5 text-xs'">
      Chaque carte jugée avec ce que le joueur savait, comme aux échecs.
      <template v-if="summaries">
        {{ analysed.length }} partie{{ analysed.length > 1 ? 's' : '' }} analysée{{
          analysed.length > 1 ? 's' : ''
        }}
        sur {{ archives.length }} dans cette sélection.
      </template>
    </p>

    <p v-if="!summaries" class="py-3 text-center text-sage" :class="phone ? 'text-[15px]' : 'text-sm'">
      Chargement…
    </p>
    <template v-else>
      <table
        v-if="rows.length"
        class="w-full border-collapse text-[13px] tabular-nums"
        :class="phone ? '' : 'max-w-[1100px]'"
      >
        <thead>
          <tr class="text-sage" :class="phone ? 'text-[12px]' : 'text-[11px] tracking-[.04em]'">
            <th class="pb-1.5 text-left font-semibold">JOUEUR</th>
            <th v-if="!phone" class="pb-1.5 text-right font-semibold">CARTES</th>
            <th
              v-for="q in JUDGED_QUALITIES"
              :key="q"
              class="pb-1.5 pl-2 text-right font-semibold"
              :style="{ color: QUALITY_COLOR[q] }"
            >
              {{ QUALITY_SYMBOL[q] }}
            </th>
            <th class="pb-1.5 pl-2 text-right font-semibold">JUSTES</th>
            <th class="pb-1.5 pl-2 text-right font-semibold">{{ phone ? 'PERTE' : 'PERTE / CARTE' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.player" class="border-t border-white/8">
            <td class="py-2 pr-2 font-semibold">{{ nameOf(r.player) }}</td>
            <td v-if="!phone" class="py-2 text-right text-mist">{{ r.cards }}</td>
            <td
              v-for="s in r.shares"
              :key="s.q"
              class="py-2 pl-2 text-right"
              :class="s.share === 0 ? 'text-dusk' : 'font-semibold'"
              :style="s.share === 0 ? undefined : { color: QUALITY_COLOR[s.q] }"
            >
              {{ share(s.share) }}
            </td>
            <td class="py-2 pl-2 text-right font-semibold text-ivory">
              {{ r.accuracy === null ? '—' : pct(r.accuracy) }}
            </td>
            <td class="py-2 pl-2 text-right text-mist">{{ r.lostPerCard.toFixed(1).replace('.', ',') }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="rows.length" class="mt-1 text-dusk" :class="phone ? 'text-[12px]' : 'text-[11px]'">
        ! meilleure · ✓ bonne · ?! imprécision · ? erreur · ?? gaffe, en % des cartes jugées (les cartes
        forcées ne comptent pas). Perte : points de chances de contrat perdus par carte, en moyenne.
      </p>
      <p v-else class="py-2 text-sage" :class="phone ? 'text-[15px]' : 'text-sm'">
        Aucune partie analysée dans cette sélection.
      </p>

      <!-- The run of the core team's games not analysed yet -->
      <div v-if="running && progress" class="mt-3">
        <div class="h-2 overflow-hidden rounded-full bg-white/10">
          <div class="h-full rounded-full bg-gold transition-all" :style="{ width: `${percent}%` }"></div>
        </div>
        <div class="mt-1.5 flex items-center gap-3">
          <p class="grow text-sage" :class="phone ? 'text-[13px]' : 'text-xs'">
            Partie {{ progress.game }} sur {{ progress.games }}
            <template v-if="progress.deals"> · donne {{ progress.deal }} sur {{ progress.deals }}</template>
          </p>
          <button
            type="button"
            class="cursor-pointer rounded-lg border border-white/15 px-3 py-1 text-[13px] font-semibold text-mist hover:border-white/35"
            @click="stop"
          >
            Arrêter
          </button>
        </div>
        <p class="mt-1 text-dusk" :class="phone ? 'text-[12px]' : 'text-[11px]'">
          L'analyse continue en changeant d'onglet ou d'écran, et recharger la page l'arrête. Chaque donne
          analysée est gardée : la suite reprend où elle s'est arrêtée.
        </p>
      </div>
      <button
        v-else-if="todo.length"
        type="button"
        class="mt-3 min-h-10 w-full cursor-pointer rounded-xl bg-gold px-3 py-1.5 leading-tight font-bold text-felt transition hover:brightness-110"
        :class="phone ? 'text-[15px]' : 'max-w-[520px] text-sm'"
        @click="analyse"
      >
        Analyser {{ todo.length === 1 ? 'la partie' : `les ${todo.length} parties` }} de la core team pas
        encore analysée{{ todo.length > 1 ? 's' : '' }}
      </button>
      <p v-else class="mt-2 text-dusk" :class="phone ? 'text-[13px]' : 'text-xs'">
        Toutes les parties de la core team sont analysées.
      </p>
      <p v-if="lastRun && !running" class="mt-1 text-sage" :class="phone ? 'text-[13px]' : 'text-xs'">
        {{ lastRun.stopped ? 'Analyse arrêtée' : 'Analyse terminée' }} : {{ lastRun.analysed }} partie{{
          lastRun.analysed > 1 ? 's' : ''
        }}
        analysée{{ lastRun.analysed > 1 ? 's' : '' }}
        pendant cette session.
      </p>
      <p
        v-if="failed.length && !running"
        class="mt-1 text-[#e0876a]"
        :class="phone ? 'text-[13px]' : 'text-xs'"
      >
        {{ failed.length }} partie{{ failed.length > 1 ? 's' : '' }} non analysée{{
          failed.length > 1 ? 's' : ''
        }}
        ({{ failed.join(', ') }}) : relancer pour réessayer.
      </p>
    </template>
  </section>
</template>
