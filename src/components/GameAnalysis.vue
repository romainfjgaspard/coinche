<script setup lang="ts">
/**
 * The analysis of a whole game, on demand: every deal played goes through the card-by-card
 * analysis, one after the other. It gives what each one lost per card at stake and how
 * accurately they played, and the biggest turning points: the cards that cost their side the
 * most.
 *
 * It goes on when this screen is left (see `useDealAnalysis`), and shows where it is on return.
 */
import { computed } from 'vue'
import type { JudgedCard } from '../game/cardAnalysis'
import { type PlayerId, teamOfPlayer } from '../game/players'
import CardText from './CardText.vue'
import { DEAL_SECONDS } from '../game/analysisMethod'
import { JUDGED_QUALITIES, measurePlay, tallyDeal } from '../game/playQuality'
import { QUALITY_COLOR, QUALITY_SYMBOL, lossText } from './qualityMarks'
import { analyzableDeals } from '../game/review'
import { nameOf } from '../stores/roster'
import { notKeptText } from '../composables/useAnalysisSummaries'
import { useDealAnalysis } from '../composables/useDealAnalysis'
import { injectGameView } from '../composables/useGameView'

const game = injectGameView()
const { ask, stop, taskOf, tasksOf, roundOf } = useDealAnalysis()
/** Null on a device that may not run an analysis and keep it. */
const keeper = game.analyses.keeper

/** The deals that can be analysed: played to the end, with a suit as trumps or a capot. */
const deals = computed(() => analyzableDeals(game.events.value, game.seating.value))

/** The analyses kept, by any of the four: only the others are computed. */
const known = (n: number): JudgedCard[] | null => {
  const kept = game.analyses.byDeal.value.get(n)
  if (kept || !keeper.value) return kept ?? null
  const task = taskOf(keeper.value.code, n)
  return task?.state === 'kept' ? task.judged : null
}
const missing = computed(() => deals.value.filter((d) => !known(d.number)))
const outcomes = computed<{ number: number; judged: JudgedCard[] }[] | null>(() =>
  deals.value.length && !missing.value.length
    ? deals.value.map((d) => ({ number: d.number, judged: known(d.number)! }))
    : null,
)

/** Where the analyses of the game are, whoever asked for them on this device: a deal or all. */
const progress = computed(() => {
  const round = keeper.value && roundOf(keeper.value.code)
  if (!round) return null
  const now = tasksOf(keeper.value!.code).find((t) => t.state === 'computing' || t.state === 'keeping')
  const share = now?.total ? now.done / now.total : 0
  return { rank: round.over + 1, asked: round.asked, percent: (100 * (round.over + share)) / round.asked }
})
/** What could not be done: a deal not computed, or an analysis or a summary not kept. */
const failure = computed(() => {
  const failed = keeper.value
    ? tasksOf(keeper.value.code).find((t) => t.state === 'notComputed' || t.state === 'notKept')
    : undefined
  if (!failed) return null
  return failed.state === 'notKept' ? notKeptText(failed.error) : `Donne ${failed.deal} : le calcul a échoué.`
})

function analyze(): void {
  if (keeper.value) ask(keeper.value, game.seating.value, missing.value)
}
function stopIt(): void {
  if (keeper.value) stop(keeper.value.code)
}

const SYMBOL = QUALITY_SYMBOL
const COLOR = QUALITY_COLOR

const players = computed<PlayerId[]>(() => game.players.value)
/**
 * Each player over the game, measured as in the table of all the games: the odds lost per
 * card at stake beside the accuracy. One game tells nobody apart: neither band nor rank.
 */
const balance = computed(() => {
  if (!outcomes.value) return []
  const deals = outcomes.value.map((r) => ({ deal: r.number, players: tallyDeal(r.judged) }))
  const measures = new Map(measurePlay([deals]).map((m) => [m.player, m]))
  return players.value.map((p) => {
    const m = measures.get(p)
    return {
      p,
      counts: JUDGED_QUALITIES.map((q) => ({ q, count: m?.tally[q] ?? 0 })),
      accurate: m?.accuracy == null ? null : Math.round(m.accuracy),
      loss: m?.loss == null ? null : lossText(m.loss),
      atStake: m?.atStake ?? 0,
      noStake: m?.noStake ?? 0,
    }
  })
})
/** Les cartes qui ont coûté le plus de chances à leur camp. */
const turningPoints = computed(() =>
  (outcomes.value ?? [])
    .flatMap((r) => r.judged.map((j) => ({ ...j, deal: r.number })))
    .filter((j) => j.oddsLoss >= 12)
    .sort((a, b) => b.oddsLoss - a.oddsLoss)
    .slice(0, 5),
)
const nameColor = (p: PlayerId): string =>
  teamOfPlayer(p, game.seating.value) === game.us.value ? 'text-gold' : 'text-them'
</script>

<template>
  <section class="mt-4 rounded-xl border border-white/10 bg-white/4 px-4 py-3">
    <h2 class="text-[15px] font-semibold lg:text-[15px]">Analyse de la partie</h2>
    <template v-if="!outcomes">
      <p class="mt-1 text-[13px] lg:text-xs leading-relaxed text-sage">
        Chaque carte de chaque donne jugée avec ce que le joueur savait, comme aux échecs : qui joue le plus
        juste, et quelles cartes ont coûté le plus cher.
      </p>
      <!-- Only a device that sat at the game runs an analysis; the others see those kept -->
      <p v-if="!keeper" class="mt-2 text-[13px] lg:text-xs text-dusk">
        {{
          !deals.length
            ? 'Aucune donne à analyser.'
            : `${deals.length - missing.length} donne${deals.length - missing.length > 1 ? 's' : ''} analysée${deals.length - missing.length > 1 ? 's' : ''} sur ${deals.length}. L'analyse se lance depuis un appareil qui était à la partie.`
        }}
      </p>
      <template v-else>
        <!-- The button and the progress take the same place: nothing moves at the click -->
        <div v-if="progress" class="mt-3 flex h-10 items-center gap-3" role="status">
          <div class="min-w-0 flex-1">
            <div class="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                class="h-full rounded-full bg-gold transition-all"
                :style="{ width: `${progress.percent}%` }"
              ></div>
            </div>
            <p class="mt-1 truncate text-[13px] lg:text-xs text-sage">
              Donne {{ progress.rank }} sur {{ progress.asked }}…
            </p>
          </div>
          <button
            type="button"
            class="h-10 shrink-0 cursor-pointer rounded-xl border border-white/15 px-4 text-[15px] lg:text-sm font-medium text-mist transition hover:border-white/35"
            @click="stopIt"
          >
            Arrêter
          </button>
        </div>
        <button
          v-else
          type="button"
          :disabled="!deals.length"
          class="mt-3 block h-10 w-full cursor-pointer rounded-xl bg-gold text-sm leading-tight font-bold text-felt transition enabled:hover:brightness-110 disabled:opacity-40"
          @click="analyze"
        >
          {{
            !deals.length
              ? 'Aucune donne à analyser'
              : missing.length === deals.length
                ? `Analyser les ${deals.length} donne${deals.length > 1 ? 's' : ''} · environ ${Math.max(1, Math.round((deals.length * DEAL_SECONDS) / 60))} min`
                : `Analyser ${missing.length === 1 ? 'la donne restante' : `les ${missing.length} donnes restantes`}`
          }}<span v-if="missing.length < deals.length" class="max-lg:hidden">
            · {{ deals.length - missing.length }} déjà faite{{
              deals.length - missing.length > 1 ? 's' : ''
            }}</span
          >
        </button>
        <p v-if="deals.length" class="mt-1.5 text-[13px] lg:text-xs text-dusk">
          Tu peux quitter cet écran : l'analyse se poursuit. Fermer ou recharger la page l'arrête, et les
          donnes déjà faites sont gardées.
        </p>
      </template>
    </template>

    <template v-else>
      <table class="mt-2 w-full border-collapse text-[15px] tabular-nums lg:max-w-[760px] lg:text-[13px]">
        <thead>
          <tr class="text-[13px] text-sage lg:text-[11px]">
            <th class="pb-1 text-left font-semibold">Joueur</th>
            <th class="pb-1 text-right font-semibold">Perte</th>
            <th class="pb-1 text-right font-semibold max-lg:hidden">À enjeu</th>
            <th class="pb-1 text-right font-semibold max-lg:hidden">Sans enjeu</th>
            <th
              v-for="q in JUDGED_QUALITIES"
              :key="q"
              class="w-[9%] pb-1 text-right font-semibold lg:w-14"
              :style="{ color: COLOR[q] }"
            >
              {{ SYMBOL[q] }}
            </th>
            <th class="pb-1 text-right font-semibold">Justes</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in balance" :key="b.p" class="border-t border-white/8" :data-player="b.p">
            <td class="py-1.5 font-semibold" :class="nameColor(b.p)">{{ nameOf(b.p) }}</td>
            <td class="py-1.5 text-right font-semibold text-ivory">{{ b.loss ?? '—' }}</td>
            <td class="py-1.5 text-right text-mist max-lg:hidden">{{ b.atStake }}</td>
            <td class="py-1.5 text-right text-mist max-lg:hidden">{{ b.noStake }}</td>
            <td
              v-for="c in b.counts"
              :key="c.q"
              class="py-1.5 text-right"
              :class="c.count ? 'font-semibold' : 'text-dusk'"
              :style="c.count ? { color: COLOR[c.q] } : undefined"
            >
              {{ c.count }}
            </td>
            <td class="py-1.5 text-right font-semibold">
              {{ b.accurate === null ? '—' : `${b.accurate} %` }}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="mt-1 text-[13px] leading-relaxed text-dusk lg:max-w-[760px] lg:text-[11px]">
        Perte : points de chances de contrat perdus par carte à enjeu, une carte où il y avait un choix à
        faire. ! meilleure · ✓ bonne · ?! imprécision · ? erreur · ?? gaffe, en nombre de cartes, forcées
        exclues. Une partie ne départage personne : la comparaison est dans «&nbsp;Qualité du jeu&nbsp;», sur
        toutes les parties.
      </p>

      <h3 class="mt-3 text-[15px] lg:text-[13px] font-semibold">Les tournants de la partie</h3>
      <p v-if="!turningPoints.length" class="mt-1 text-[13px] lg:text-xs text-sage">
        Aucune carte n'a coûté plus de 12 % de chances à son camp.
      </p>
      <div
        v-for="t in turningPoints"
        :key="`${t.deal}-${t.card}`"
        class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-white/8 py-1.5 text-[15px] lg:flex-nowrap lg:text-[13px]"
      >
        <span class="w-[76px] shrink-0 lg:w-14 text-[13px] lg:text-xs text-sage"
          >D{{ t.deal }} · pli {{ t.trick }}</span
        >
        <span class="w-16 shrink-0 truncate lg:w-14 font-semibold" :class="nameColor(t.player)">{{
          nameOf(t.player)
        }}</span>
        <span class="shrink-0"><CardText :card="t.card" /></span>
        <span class="shrink-0 text-[13px] lg:text-xs font-bold" :style="{ color: COLOR[t.quality] }"
          >−{{ Math.round(t.oddsLoss) }} %</span
        >
        <!-- Sur téléphone, « mieux : » passe sous la ligne plutôt que d'être tronqué -->
        <span
          v-if="t.bestOption"
          class="w-full min-w-0 truncate pl-[84px] text-[13px] text-mist lg:w-auto lg:pl-0 lg:text-xs"
        >
          mieux : <CardText :card="t.bestOption" />
        </span>
      </div>
      <p class="mt-2 text-[13px] lg:text-[11px] text-dusk">
        « −20 % » : la carte a fait perdre 20 points de chances à son camp (réussir le contrat, ou le faire
        chuter).
      </p>
    </template>
    <p v-if="failure" class="mt-2 text-[15px] text-[#f0a293] lg:text-sm" role="alert">{{ failure }}</p>
  </section>
</template>
