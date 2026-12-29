<script setup lang="ts">
/**
 * The card-by-card analysis of a deal, on demand: each card judged from the seat of the one
 * who played it, with what they knew (see `cardAnalysis.ts`). A line per player, the odds of
 * the contract card after card, then the detail trick by trick.
 *
 * It goes on when this screen is left (see `useDealAnalysis`), and shows where it is on return.
 */
import { computed } from 'vue'
import type { ReviewedDeal } from '../game/review'
import type { JudgedCard, Quality } from '../game/cardAnalysis'
import { type PlayerId, teamOfPlayer } from '../game/players'
import type { Card } from '../game/cards'
import { oddsCurve } from '../game/oddsCurve'
import CardText from './CardText.vue'
import { nameOf } from '../stores/roster'
import { DEAL_SECONDS, SAMPLES } from '../game/analysisMethod'
import { notKeptText } from '../composables/useAnalysisSummaries'
import { useDealAnalysis } from '../composables/useDealAnalysis'
import { injectGameView } from '../composables/useGameView'

const props = defineProps<{ deal: ReviewedDeal }>()
const game = injectGameView()
const { ask, stop, taskOf, underWay } = useDealAnalysis()
/** Null on a device that may not run an analysis and keep it. */
const keeper = game.analyses.keeper
const task = computed(() => (keeper.value ? taskOf(keeper.value.code, props.deal.number) : null))
const pending = computed(() => underWay(task.value ?? undefined))
const kept = computed(() => game.analyses.byDeal.value.has(props.deal.number) || task.value?.state === 'kept')

/** The analysis of this deal: the one kept, by anyone, or else what was just computed here. */
const judged = computed<JudgedCard[] | null>(
  () => game.analyses.byDeal.value.get(props.deal.number) ?? task.value?.judged ?? null,
)
/**
 * Why what was computed is not kept; it shows all the same, on this device only. The message
 * stays while it is tried again: nothing moves at the click.
 */
const notKept = computed(() => (task.value?.error ? notKeptText(task.value.error) : null))

function analyze(): void {
  if (keeper.value) ask(keeper.value, game.seating.value, [props.deal])
}
function stopIt(): void {
  if (keeper.value) stop(keeper.value.code, props.deal.number)
}

const QUALITIES: Record<Quality, { label: string; color: string; symbol: string }> = {
  best: { label: 'Meilleure', color: '#52a884', symbol: '!' },
  good: { label: 'Bonne', color: '#8fbf7a', symbol: '✓' },
  inaccuracy: { label: 'Imprécision', color: '#e8c86a', symbol: '?!' },
  mistake: { label: 'Erreur', color: '#e0876a', symbol: '?' },
  blunder: { label: 'Gaffe', color: '#e05a48', symbol: '??' },
  forced: { label: 'Forcée', color: '#6b7f75', symbol: '—' },
}
const QUALITY_ORDER: Quality[] = ['best', 'good', 'inaccuracy', 'mistake', 'blunder']

const nameColor = (p: PlayerId): string =>
  teamOfPlayer(p, game.seating.value) === game.us.value ? 'text-gold' : 'text-them'

/** Moi, mon partenaire, puis les deux autres. */
const players = computed<PlayerId[]>(() => game.players.value)

/** Par joueur : combien de cartes dans chaque catégorie, et la part de bonnes cartes. */
const balance = computed(() => {
  if (!judged.value) return []
  return players.value.map((p) => {
    const theirs = judged.value!.filter((j) => j.player === p && j.quality !== 'forced')
    const tally = Object.fromEntries(
      QUALITY_ORDER.map((q) => [q, theirs.filter((j) => j.quality === q).length]),
    ) as Record<Quality, number>
    const goodCount = tally['best'] + tally['good']
    return { p, tally, precision: theirs.length ? Math.round((100 * goodCount) / theirs.length) : null }
  })
})

/** The curve: the odds of the contract before the first card, then after each one. */
const W = 360
const H = 120
const curve = computed(() => {
  const j = judged.value
  if (!j) return null
  const values = oddsCurve(j)
  const X = (i: number) => 26 + (i / (values.length - 1)) * (W - 34)
  const Y = (v: number) => 8 + (1 - v / 100) * (H - 24)
  return {
    pathD: values.map((v, i) => `${i === 0 ? 'M' : 'L'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' '),
    points: j
      .map((x, i) => ({ x: X(i + 1), y: Y(values[i + 1]), q: x.quality }))
      .filter((pt) => pt.q === 'inaccuracy' || pt.q === 'mistake' || pt.q === 'blunder'),
    tricks: [...Array(9).keys()].map((k) => ({ k, x: X(k * 4) })),
    Y,
  }
})

const perTrick = computed(() => {
  if (!judged.value) return []
  return props.deal.tricks.map((p) => ({
    number: p.number,
    cards: judged.value!.filter((j) => j.trick === p.number),
  }))
})
const oddsOf = (j: JudgedCard, c: Card): number => Math.round(j.options.find((o) => o.card === c)?.odds ?? 0)
</script>

<template>
  <section class="mt-5 border-t border-white/10 pt-4">
    <h3 class="text-[15px] font-semibold">Carte par carte</h3>
    <p class="mt-1 text-xs leading-relaxed text-sage">
      Chaque carte jugée avec ce que le joueur savait : sa main, les enchères et les cartes tombées, pas les
      mains des autres. Le critère, c'est ce qui compte au score — les chances que le contrat passe.
    </p>

    <p v-if="!judged && !keeper" class="mt-3 text-xs text-dusk">
      Pas encore analysée. L'analyse se lance depuis un appareil qui était à la partie.
    </p>
    <template v-else-if="!judged">
      <!-- The button and the progress take the same place: nothing moves at the click -->
      <div v-if="pending && task" class="mt-3 flex h-11 items-center gap-3" role="status">
        <div class="min-w-0 flex-1">
          <div class="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              class="h-full rounded-full bg-gold transition-all"
              :style="{ width: `${task.total ? (100 * task.done) / task.total : 0}%` }"
            ></div>
          </div>
          <p class="mt-1.5 truncate text-xs text-sage">
            {{
              task.state === 'waiting'
                ? 'En attente d’une autre donne'
                : `${task.done} / ${task.total} cartes · ${SAMPLES} tirages`
            }}
          </p>
        </div>
        <button
          type="button"
          class="h-11 shrink-0 cursor-pointer rounded-xl border border-white/15 px-4 text-sm font-medium text-mist transition hover:border-white/35"
          @click="stopIt"
        >
          Arrêter
        </button>
      </div>
      <button
        v-else
        type="button"
        class="mt-3 block h-11 w-full cursor-pointer rounded-xl bg-gold text-sm font-bold text-felt transition hover:brightness-110"
        @click="analyze"
      >
        Analyser chaque carte · environ {{ DEAL_SECONDS }} s
      </button>
      <p class="mt-1.5 text-xs text-dusk">
        Tu peux quitter cet écran : l'analyse se poursuit. Fermer ou recharger la page l'arrête.
      </p>
      <p v-if="task?.state === 'notComputed'" class="mt-2 text-sm text-red-card" role="alert">
        L'analyse a échoué.
      </p>
    </template>

    <template v-if="judged">
      <p v-if="kept" class="mt-2 text-[11px] text-sage">
        Analyse gardée pour les quatre joueurs : inutile de la relancer.
      </p>
      <div v-if="notKept" class="mt-2 text-sm text-[#f0a293]" role="alert">
        <p>{{ notKept }}</p>
        <button
          type="button"
          class="mt-2 h-10 w-full cursor-pointer rounded-xl border border-[#f0a293]/50 font-semibold transition enabled:hover:bg-white/5 disabled:opacity-50"
          :disabled="pending"
          @click="analyze"
        >
          {{ pending ? 'Nouvel essai…' : 'Réessayer sans refaire le calcul' }}
        </button>
      </div>
      <!-- Le bilan de chacun -->
      <table class="mt-3 w-full border-collapse text-[13px] tabular-nums">
        <thead>
          <tr class="text-[11px] text-sage">
            <th class="pb-1 text-left font-semibold">Joueur</th>
            <th
              v-for="q in QUALITY_ORDER"
              :key="q"
              class="pb-1 text-center font-semibold"
              :title="QUALITIES[q].label"
            >
              <span :style="{ color: QUALITIES[q].color }">{{ QUALITIES[q].symbol }}</span>
            </th>
            <th class="pb-1 text-right font-semibold">Justes</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in balance" :key="b.p" class="border-t border-white/8">
            <td class="py-1.5 font-semibold" :class="nameColor(b.p)">{{ nameOf(b.p) }}</td>
            <td
              v-for="q in QUALITY_ORDER"
              :key="q"
              class="py-1.5 text-center"
              :class="b.tally[q] ? '' : 'text-dusk'"
            >
              {{ b.tally[q] }}
            </td>
            <td class="py-1.5 text-right font-semibold">
              {{ b.precision === null ? '—' : `${b.precision} %` }}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="mt-1 text-[11px] text-dusk">
        ! meilleure · ✓ bonne · ?! imprécision · ? erreur · ?? gaffe. « Justes » : la part de ses cartes (non
        forcées) meilleures ou bonnes.
      </p>

      <!-- Les chances du contrat au fil des cartes -->
      <h4 class="mt-4 text-[13px] font-semibold">Chances du contrat, carte après carte</h4>
      <svg v-if="curve" :viewBox="`0 0 ${W} ${H}`" class="mt-1 w-full" role="img">
        <line
          v-for="v in [0, 50, 100]"
          :key="v"
          x1="26"
          :x2="W - 8"
          :y1="curve.Y(v)"
          :y2="curve.Y(v)"
          stroke="rgba(255,255,255,.08)"
        />
        <text
          v-for="v in [0, 50, 100]"
          :key="`t${v}`"
          x="22"
          :y="curve.Y(v) + 3"
          text-anchor="end"
          font-size="8"
          fill="#8fa89a"
        >
          {{ v }}%
        </text>
        <text
          v-for="p in curve.tricks.slice(0, 8)"
          :key="`p${p.k}`"
          :x="p.x + 2"
          :y="H - 4"
          font-size="8"
          fill="#8fa89a"
        >
          pli {{ p.k + 1 }}
        </text>
        <path :d="curve.pathD" fill="none" stroke="#d9a441" stroke-width="2" stroke-linejoin="round" />
        <circle
          v-for="(pt, i) in curve.points"
          :key="i"
          :cx="pt.x"
          :cy="pt.y"
          r="3.2"
          :fill="QUALITIES[pt.q].color"
        />
      </svg>

      <!-- Pli par pli -->
      <div v-for="p in perTrick" :key="p.number" class="mt-3">
        <p class="text-xs font-semibold text-sage">Pli {{ p.number }}</p>
        <div
          v-for="j in p.cards"
          :key="j.card"
          class="flex items-baseline gap-2 border-b border-white/5 py-1 text-[13px]"
        >
          <span class="w-16 shrink-0 truncate font-semibold" :class="nameColor(j.player)">{{
            nameOf(j.player)
          }}</span>
          <span class="w-9 shrink-0"><CardText :card="j.card" /></span>
          <span
            class="shrink-0 rounded-full px-1.5 text-[11px] font-bold"
            :style="{ color: QUALITIES[j.quality].color, background: `${QUALITIES[j.quality].color}22` }"
            >{{ QUALITIES[j.quality].label }}</span
          >
          <span v-if="j.bestOption" class="min-w-0 text-xs text-mist">
            mieux :
            <CardText :card="j.bestOption" />
            <span v-if="oddsOf(j, j.bestOption) !== oddsOf(j, j.card)" class="text-sage">
              · contrat {{ oddsOf(j, j.bestOption) }} % au lieu de {{ oddsOf(j, j.card) }} %</span
            >
            <span v-else class="text-sage">
              · {{ Math.round(j.pointsLoss) }} point{{ Math.round(j.pointsLoss) > 1 ? 's' : '' }} de plus en
              moyenne</span
            >
          </span>
        </div>
      </div>
      <p class="mt-3 text-xs text-dusk">
        Estimé en essayant {{ SAMPLES }} répartitions des cartes cachées, choisies selon ce que le joueur
        savait : les cartes tombées et les enchères. Quand le contrat est à 50 %, compter 5 points d'erreur en
        plus ou en moins : une indication, pas une vérité absolue.
      </p>
    </template>
  </section>
</template>
