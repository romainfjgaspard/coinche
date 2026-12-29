<script setup lang="ts">
/**
 * "Qualité du jeu": the card-by-card analyses of the games of the selection, compared per
 * player on the odds lost per card at stake, drawn with its band on a common axis like "Ce
 * que chacun apporte". The players are sorted on that loss and ranked only as far as their
 * bands tell them apart (`rankPlay`). The shares of each quality and the accuracy stay beside
 * it, over every judged card, and rank nobody. The section also runs the analysis of the
 * games of the selection that are not analysed yet.
 */
import { computed, onMounted, ref } from 'vue'
import type { Archive } from '../game/archive'
import { axisScale, positionOn } from '../game/boxes'
import { SHADE_HUES } from '../game/gridShade'
import { playerKey } from '../game/statsGlobal'
import { JUDGED_QUALITIES, STAKE_CARDS_MIN, measurePlay, rankPlay } from '../game/playQuality'
import { useBulkAnalysis } from '../composables/useBulkAnalysis'
import { useFloatingTip } from '../composables/useFloatingTip'
import { useSession } from '../stores/session'
import { nameOf } from '../stores/roster'
import { QUALITY_COLOR, QUALITY_SYMBOL, lossText } from './qualityMarks'
import BandMark from './BandMark.vue'
import FloatingTip from './FloatingTip.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{ archives: Archive[]; phone?: boolean }>()

const session = useSession()
const { summaries, loadSummaries, run, stop, running, progress, percent, failed, lastRun } = useBulkAnalysis()
onMounted(() => void loadSummaries())

/** The analysed games of the selection. */
const analysed = computed(() =>
  summaries.value ? props.archives.flatMap((a) => summaries.value!.get(a.code) ?? []) : [],
)
/** Those that keep their figures deal by deal: the band is computed over the deals. */
const measured = computed(() => analysed.value.flatMap((s) => (s.byDeal ? [s.byDeal] : [])))
const unmeasured = computed(() => analysed.value.length - measured.value.length)

const pct = (v: number): string => `${Math.round(v)}\u00a0%`
/** A category's share; on a phone without the unit, which the column headings make clear. */
const share = (v: number): string =>
  v === 0 ? '—' : v < 1 ? (props.phone ? '<1' : '<1\u00a0%') : props.phone ? String(Math.round(v)) : pct(v)
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n > 1 ? many : one}`

const LEVEL_CAPTION = 'Pas encore départagés'
const SHORT_CAPTION = `Pas assez de cartes à enjeu pour être comparés (moins de ${STAKE_CARDS_MIN})`

const rows = computed(() => {
  const ranked = rankPlay(measurePlay(measured.value, playerKey)).filter((r) => r.judged > 0)
  return ranked.map((r, i) => {
    const name = nameOf(r.player)
    const { standing } = r
    const before = ranked[i - 1]?.standing
    const opensGroup =
      standing.kind !== 'ranked' &&
      (before?.kind !== standing.kind ||
        (before.kind === 'level' && standing.kind === 'level' && before.group !== standing.group))
    const compared = standing.kind !== 'short' && r.loss !== null && r.band !== null
    return {
      key: r.player,
      name,
      standing,
      caption: opensGroup ? (standing.kind === 'level' ? LEVEL_CAPTION : SHORT_CAPTION) : null,
      mark: compared
        ? { loss: r.loss!, low: r.band!.low, high: r.band!.high, label: lossText(r.loss!) }
        : null,
      atStake: r.atStake,
      noStake: r.noStake,
      avoided: r.avoided === null ? '—' : pct(100 * r.avoided),
      shares: JUDGED_QUALITIES.map((q) => ({ q, share: (100 * r.tally[q]) / r.judged })),
      accuracy: r.accuracy === null ? '—' : pct(r.accuracy),
      tip: compared
        ? [
            name,
            `${lossText(r.loss!)} point${r.loss! >= 2 ? 's' : ''} de chances perdu${r.loss! >= 2 ? 's' : ''} par carte à enjeu`,
            `entre ${lossText(r.band!.low)} et ${lossText(r.band!.high)} huit fois sur dix`,
            `sur ${plural(r.atStake, 'carte')} à enjeu, en ${plural(r.deals, 'donne')}`,
          ]
        : [
            name,
            `${plural(r.atStake, 'carte')} à enjeu, en ${plural(r.deals, 'donne')}`,
            `il en faut ${STAKE_CARDS_MIN} pour être comparé aux autres`,
          ],
    }
  })
})

/** Graduation steps of the axis of the losses, in points of odds per card. */
const LOSS_STEPS = [0.5, 1, 2, 5, 10, 20, 50]
/** One axis for every player, from zero to past the widest band. */
const scale = computed(() =>
  axisScale([1, ...rows.value.flatMap((r) => (r.mark ? [r.mark.high] : []))], LOSS_STEPS),
)
const at = (v: number): string => `${positionOn(scale.value, v).toFixed(2)}%`

/** The headings of the columns. */
const HEAD = 'pb-1 text-[11px] font-semibold tracking-[.04em] text-sage'

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)

/** The games of the selection without a summary: what the button analyses. */
const todo = computed(() =>
  summaries.value ? props.archives.filter((a) => !summaries.value!.has(a.code)) : [],
)
function analyse(): void {
  void run(
    todo.value.map((a) => a.code),
    session.playerId ?? 'stats',
  )
}
</script>

<template>
  <section>
    <StatsTitle
      class="font-display text-xl"
      :class="phone ? 'mt-6 mb-1' : 'mt-7 mb-[3px] font-normal'"
      title="Qualité du jeu"
      help="qualite"
    />
    <p
      class="leading-relaxed text-sage"
      :class="phone ? 'mb-2 text-[13px]' : 'mb-2.5 max-w-[1100px] text-xs'"
    >
      Chaque carte jugée avec ce que le joueur savait, comme aux échecs. Le point : ce qu'il perd en chances
      de contrat par carte à enjeu, mieux à gauche. La bande : sa marge d'erreur ; deux bandes qui se
      recouvrent, deux joueurs pas encore départagés.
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
      <div
        v-if="rows.length"
        ref="box"
        class="relative"
        :class="phone ? '' : 'max-w-[1100px]'"
        @keydown.esc="hide"
      >
        <!-- The loss of each player on one axis; on a computer, the other figures on the same row -->
        <div
          class="grid items-center tabular-nums"
          :class="
            phone
              ? 'grid-cols-[1.25rem_4.75rem_minmax(0,1fr)_3.5rem]'
              : 'grid-cols-[1.75rem_9rem_minmax(0,1fr)_4.5rem_4.5rem_5.5rem_repeat(5,3.25rem)_4.5rem]'
          "
        >
          <span></span>
          <span :class="[HEAD, 'text-left']">JOUEUR</span>
          <span :class="[HEAD, 'text-left']">{{
            phone ? 'PERTE PAR CARTE' : 'PERTE PAR CARTE À ENJEU'
          }}</span>
          <span :class="[HEAD, 'text-right']">À ENJEU</span>
          <template v-if="!phone">
            <span :class="[HEAD, 'text-right']">ÉVITÉE</span>
            <span :class="[HEAD, 'text-right']">SANS ENJEU</span>
            <span
              v-for="q in JUDGED_QUALITIES"
              :key="q"
              :class="[HEAD, 'text-right']"
              :style="{ color: QUALITY_COLOR[q] }"
              >{{ QUALITY_SYMBOL[q] }}</span
            >
            <span :class="[HEAD, 'text-right']">JUSTES</span>
          </template>

          <template v-for="r in rows" :key="r.key">
            <p
              v-if="r.caption"
              class="col-span-full pt-2 pb-0.5 font-semibold text-sage"
              :class="phone ? 'text-[12px]' : 'text-[11px]'"
            >
              {{ r.caption }}
            </p>
            <div
              class="contents"
              :class="r.standing.kind === 'short' ? 'text-dusk' : ''"
              :data-player="r.key"
              :data-standing="r.standing.kind"
              :aria-label="r.tip.join('. ')"
            >
              <span class="flex h-11 items-center justify-center">
                <span
                  v-if="r.standing.kind === 'ranked'"
                  class="text-[13px] font-bold text-ivory"
                  :aria-label="`rang ${r.standing.rank}`"
                  >{{ r.standing.rank }}</span
                >
                <span v-else-if="r.standing.kind === 'level'" class="h-full w-0.5 bg-sage/50"></span>
              </span>
              <span class="truncate pr-2 font-semibold" :class="phone ? 'text-[14px]' : 'text-[13px]'">{{
                r.name
              }}</span>
              <BandMark
                v-if="r.mark"
                :scale="scale"
                :low="r.mark.low"
                :high="r.mark.high"
                :value="r.mark.loss"
                :label="r.mark.label"
                :color="SHADE_HUES.gold"
                :reference="0"
                :ring="tip?.id === r.key"
                @pointerenter="onHover(r.key, r.tip, $event)"
                @pointerleave="onLeave"
                @click="show(r.key, r.tip, $event)"
              />
              <span
                v-else
                class="relative flex h-11 cursor-default items-center"
                :class="phone ? 'text-[13px]' : 'text-xs'"
                @pointerenter="onHover(r.key, r.tip, $event)"
                @pointerleave="onLeave"
                @click="show(r.key, r.tip, $event)"
              >
                pas assez de cartes
                <span
                  v-if="tip?.id === r.key"
                  class="pointer-events-none absolute inset-0 rounded-[4px] ring-1 ring-ivory/50"
                ></span>
              </span>
              <span
                class="text-right"
                :class="[
                  phone ? 'text-[14px]' : 'text-[13px]',
                  r.standing.kind === 'short' ? '' : 'text-mist',
                ]"
                >{{ r.atStake }}</span
              >
              <template v-if="!phone">
                <span
                  class="text-right text-[13px]"
                  :class="r.standing.kind === 'short' ? '' : 'text-mist'"
                  >{{ r.avoided }}</span
                >
                <span
                  class="text-right text-[13px]"
                  :class="r.standing.kind === 'short' ? '' : 'text-mist'"
                  >{{ r.noStake }}</span
                >
                <span
                  v-for="s in r.shares"
                  :key="s.q"
                  class="text-right text-[13px]"
                  :class="s.share === 0 ? 'text-dusk' : 'font-semibold'"
                  :style="s.share === 0 ? undefined : { color: QUALITY_COLOR[s.q] }"
                  >{{ share(s.share) }}</span
                >
                <span
                  class="text-right text-[13px] font-semibold"
                  :class="r.standing.kind === 'short' ? '' : 'text-ivory'"
                  >{{ r.accuracy }}</span
                >
              </template>
            </div>
          </template>

          <div class="relative col-start-3 h-5 text-[11px] text-dusk">
            <span
              v-for="(t, i) in scale.ticks"
              :key="t"
              class="absolute top-1 whitespace-nowrap"
              :style="{
                left: at(t),
                transform: `translateX(${i === 0 ? '0' : i === scale.ticks.length - 1 ? '-100%' : '-50%'})`,
              }"
              >{{ String(t).replace('.', ',') }}</span
            >
          </div>
        </div>

        <!-- On a phone, the other figures in a table of their own, the players in the same order -->
        <table v-if="phone" class="mt-3 w-full border-collapse text-[13px] tabular-nums">
          <thead>
            <tr class="text-[12px] text-sage">
              <th class="pb-1.5 text-left font-semibold">JOUEUR</th>
              <th class="pb-1.5 pl-1 text-right font-semibold">ÉVITÉE</th>
              <th class="pb-1.5 pl-1 text-right leading-tight font-semibold">SANS<br />ENJEU</th>
              <th
                v-for="q in JUDGED_QUALITIES"
                :key="q"
                class="pb-1.5 pl-2 text-right font-semibold"
                :style="{ color: QUALITY_COLOR[q] }"
              >
                {{ QUALITY_SYMBOL[q] }}
              </th>
              <th class="pb-1.5 pl-1 text-right font-semibold">JUSTES</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in rows"
              :key="r.key"
              class="border-t border-white/8"
              :class="r.standing.kind === 'short' ? 'text-dusk' : ''"
            >
              <td class="max-w-[4.75rem] truncate py-2 pr-1 font-semibold">{{ r.name }}</td>
              <td class="py-2 pl-1 text-right" :class="r.standing.kind === 'short' ? '' : 'text-mist'">
                {{ r.avoided }}
              </td>
              <td class="py-2 pl-1 text-right" :class="r.standing.kind === 'short' ? '' : 'text-mist'">
                {{ r.noStake }}
              </td>
              <td
                v-for="s in r.shares"
                :key="s.q"
                class="py-2 pl-2 text-right"
                :class="s.share === 0 ? 'text-dusk' : 'font-semibold'"
                :style="s.share === 0 ? undefined : { color: QUALITY_COLOR[s.q] }"
              >
                {{ share(s.share) }}
              </td>
              <td
                class="py-2 pl-1 text-right font-semibold"
                :class="r.standing.kind === 'short' ? '' : 'text-ivory'"
              >
                {{ r.accuracy }}
              </td>
            </tr>
          </tbody>
        </table>
        <FloatingTip :tip="tip" />
      </div>
      <p
        v-if="rows.length"
        class="mt-1 leading-relaxed text-dusk"
        :class="phone ? 'text-[12px]' : 'max-w-[1100px] text-[11px]'"
      >
        Perte : points de chances de contrat perdus par carte à enjeu, une carte où il y avait un choix à
        faire. Évitée : la part évitée de ce qu'aurait perdu une carte posée au hasard. ! meilleure · ✓ bonne
        · ?! imprécision · ? erreur · ?? gaffe, en % des cartes jugées, forcées exclues ; justes : meilleures
        et bonnes. Seule la perte range les joueurs.
      </p>
      <p v-else class="py-2 text-sage" :class="phone ? 'text-[15px]' : 'text-sm'">
        Aucune partie analysée dans cette sélection.
      </p>
      <p v-if="unmeasured" class="mt-1 text-sage" :class="phone ? 'text-[12px]' : 'text-[11px]'">
        {{ unmeasured }} partie{{ unmeasured > 1 ? 's' : '' }} analysée{{ unmeasured > 1 ? 's' : '' }} sans le
        détail donne par donne {{ unmeasured > 1 ? "n'entrent" : "n'entre" }} pas dans ce tableau.
      </p>

      <!-- The run of the games of the selection not analysed yet -->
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
        Analyser {{ todo.length === 1 ? 'la partie' : `les ${todo.length} parties` }} de cette sélection pas
        encore analysée{{ todo.length > 1 ? 's' : '' }}
      </button>
      <p v-else class="mt-2 text-dusk" :class="phone ? 'text-[13px]' : 'text-xs'">
        Toutes les parties de cette sélection sont analysées.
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
