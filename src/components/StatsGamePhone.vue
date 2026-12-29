<script setup lang="ts">
/**
 * The "Partie" view on a phone: Score, Enchères, Jeu and Donnes of the game shown, the game
 * in progress or a finished game read back (see `useGameView`). Live for the game in
 * progress: an event arrives, the figures move.
 */
import { computed } from 'vue'
import type { PlayerId } from '../game/players'
import { teamOfPlayer } from '../game/players'
import { GRID_SURFACE, SHADE_HUES } from '../game/gridShade'
import { nameOf } from '../stores/roster'
import { balance, biggestDeal, cascade, averageBid } from '../game/stats'
import { injectGameView } from '../composables/useGameView'
import { biggestDealFact, coinchesFact } from './gameFacts'
import StatsTitle from './StatsTitle.vue'
import SubTabs from './SubTabs.vue'
import StatsBidding from './StatsBidding.vue'
import StatsGaps from './StatsGaps.vue'
import StatsTimes from './StatsTimes.vue'
import StatsDeals from './StatsDeals.vue'
import StatsGameFinesses from './StatsGameFinesses.vue'
import StatsSituations from './StatsSituations.vue'

/** While a finished game is read: the sub-tabs and the place of the scoreboard, then the slot. */
defineProps<{ pending?: boolean }>()
/** The sub-tab shown, held by the screen: it follows in the address. */
const gameView = defineModel<string>('view', { required: true })

/** The sub-tabs of a game: one page per theme. */
const SUB_TABS_GAME = [
  { id: 'score', label: 'Score' },
  { id: 'bidding', label: 'Enchères' },
  { id: 'playing', label: 'Jeu' },
  { id: 'deals', label: 'Donnes' },
] as const

const game = injectGameView()
const myTeam = game.us
const seating = game.seating
const scoreCurve = game.scoreCurve
const target = game.target
const blitz = game.blitz
const dealsPlayedCount = game.dealsPlayed
const gamePlayers = game.players
const gamePlayerColors = game.playerColors
const gameCalls = game.calls
const gameBidding = game.bidding
const gameTakes = game.tierTakes
const gameGaps = game.gaps
const gameTimes = game.times

const GOLD = '#d9a441'
const BLUE = '#7fa8c9'

/** The reader's team is always "us": the colours follow the team, not its number. */
const isMyTeam = (team: 0 | 1): boolean => team === myTeam.value

const scores = game.scores
const us = computed(() => scores.value[myTeam.value])
const them = computed(() => scores.value[myTeam.value === 0 ? 1 : 0])

/**
 * The points of the score curve that tell a contract: green when it was made, red when it
 * failed, on the line of the team that took. The lines keep the colours of the teams.
 */
const MARK_HUE = { made: SHADE_HUES.green, down: SHADE_HUES.red }
const MARK_WORDS = { made: 'contrat réussi', down: 'contrat chuté' }
function markOf(deal: number, team: 0 | 1) {
  const mark = game.takeMark(deal, team)
  const side = isMyTeam(team) ? 'nous' : 'eux'
  return mark && { fill: MARK_HUE[mark], title: `Donne ${deal} : ${MARK_WORDS[mark]} par ${side}` }
}

/**
 * The score curve: two polylines in a 360 × 170 frame. Each deal has its point and its
 * number, and the final score is written at the end of each curve, so that nothing has
 * to be guessed.
 */
const curve = computed(() => {
  const points = scoreCurve.value
  const max = Math.max(320, ...points.map((p) => Math.max(...p.scores)))
  const n = Math.max(1, points.length - 1)
  const x = (i: number): number => 34 + (i / n) * 262
  const y = (v: number): number => 140 - (v / max) * 126
  const them = myTeam.value === 0 ? 1 : 0
  const seriesOf = (team: 0 | 1) =>
    points.map((p, i) => ({ x: x(i), y: y(p.scores[team]), mark: markOf(p.deal, team) }))
  const row = (team: 0 | 1): string =>
    seriesOf(team)
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ')
  const tiers = [0, Math.round(max / 2), max]
  const last = points.at(-1)
  // The two end labels must not overlap when the scores are close.
  let yUs = last ? y(last.scores[myTeam.value]) : 0
  let yThem = last ? y(last.scores[them]) : 0
  if (Math.abs(yUs - yThem) < 12) {
    const middle = (yUs + yThem) / 2
    const usOnTop = last ? last.scores[myTeam.value] >= last.scores[them] : true
    yUs = middle + (usOnTop ? -6 : 6)
    yThem = middle + (usOnTop ? 6 : -6)
  }
  // One deal number out of two beyond fifteen, so that they stay readable.
  const step = points.length > 16 ? 2 : 1
  /**
   * The score above each point, for the team that scored on that deal: the other one does
   * not move, its point keeps the previous label. The last point already has its own.
   */
  const labels = points.flatMap((p, i) => {
    if (i === 0 || i === points.length - 1) return []
    const prev = points[i - 1]
    return ([myTeam.value, them] as const)
      .filter((t) => p.scores[t] !== prev.scores[t])
      .map((t) => ({
        key: `${i}-${t}`,
        x: x(i),
        y: y(p.scores[t]) - 6,
        v: p.scores[t],
        us: t === myTeam.value,
      }))
  })
  return {
    labels,
    us: row(myTeam.value),
    them: row(them),
    pointsUs: seriesOf(myTeam.value),
    pointsThem: seriesOf(them),
    tiers: tiers.map((v) => ({ v, y: y(v) })),
    // The number of the deal, not its rank: a void deal leaves no point.
    deals: points.map((p, i) => ({ i, n: p.deal, x: x(i) })).filter((d) => d.i % step === 0),
    end: last
      ? {
          x: x(points.length - 1) + 8,
          us: last.scores[myTeam.value],
          them: last.scores[them],
          yUs,
          yThem,
        }
      : null,
  }
})

/** The momentum as a cascade, as on PC: each bar starts where the previous one ends. */
const MOMENTUM_HEIGHT = 170
/** Room for the points at the end of the bars, above and below, clear of the axis. */
const LABEL_ROOM = 18
const momentum = computed(() => {
  const c = cascade(game.momentumBars.value, myTeam.value)
  const hi = Math.max(0, ...c.map((b) => Math.max(b.before, b.after)))
  const lo = Math.min(0, ...c.map((b) => Math.min(b.before, b.after)))
  const span = MOMENTUM_HEIGHT - 2 * LABEL_ROOM
  const y = (v: number) => LABEL_ROOM + ((hi - v) / Math.max(1, hi - lo)) * span
  // Beyond sixteen deals, one number out of two, so that they do not overlap.
  const every = c.length > 16 ? 2 : 1
  return {
    zeroY: y(0),
    barItems: c.map((b) => {
      const top = y(Math.max(b.before, b.after))
      return {
        deal: b.deal,
        shown: (b.deal - 1) % every === 0,
        us: b.us,
        fell: b.fell,
        points: b.points,
        top: top,
        end: y(b.after),
        height: Math.max(2, y(Math.min(b.before, b.after)) - top),
      }
    }),
  }
})

/** The takes, player by player, without a percentage: too few deals for one. */
const takes = computed(() =>
  seating.value
    .map((p) => {
      const t = game.playerTallies.value.get(p)
      const outcomes = game.dealSummaries.value
        .filter((d) => d.taker === p && d.status !== null)
        .map((d) => d.status !== 'down')
      return {
        id: p,
        name: nameOf(p),
        takes: t?.takes ?? 0,
        outcomes,
        bidEntry: t ? averageBid(t) : null,
        balance: t ? balance(t) : 0,
        color: isMyTeam(teamOfPlayer(p, seating.value)) ? GOLD : BLUE,
      }
    })
    .sort((a, b) => b.balance - a.balance),
)

/** "Roux ×2, Viv" rather than "Roux, Roux, Viv". */
function byPlayer(players: PlayerId[]): string {
  const n = new Map<PlayerId, number>()
  for (const j of players) n.set(j, (n.get(j) ?? 0) + 1)
  return [...n].map(([j, k]) => (k > 1 ? `${nameOf(j)} ×${k}` : nameOf(j))).join(', ')
}

/** "Benel & Viv ×2, Roux & Romain": a shame star goes to the team. */
function byTeam(teams: (0 | 1)[]): string {
  const n: [number, number] = [0, 0]
  for (const t of teams) n[t] += 1
  return ([0, 1] as const)
    .filter((t) => n[t] > 0)
    .map((t) => {
      const names = seating.value
        .filter((p) => teamOfPlayer(p, seating.value) === t)
        .map(nameOf)
        .join(' & ')
      return n[t] > 1 ? `${names} ×${n[t]}` : names
    })
    .join(', ')
}

/** The players of a team, by name: « Romain & Viv ». */
const teamName = (team: 0 | 1): string => game.teamPlayers(team).map(nameOf).join(' & ')

const playedTricks = computed(() => {
  // The deals played to their end: the deal in progress has told nothing yet.
  const list = game.dealSummaries.value.filter((d) => d.status !== null)
  const shameStars = list.filter((d) => d.shameStar)
  const forgets = list.filter((d) => d.beloteForgottenBy)
  return [
    {
      title: 'Étoiles de la honte',
      // DEC-8: the star goes to the taker's team, "Benel & Viv ×2".
      value:
        shameStars.length === 0
          ? 'aucune'
          : byTeam(shameStars.map((d) => teamOfPlayer(d.shameStar!, seating.value))),
      alert: shameStars.length > 0,
      details: [],
    },
    {
      title: 'Belotes oubliées',
      value: forgets.length === 0 ? 'aucune' : byPlayer(forgets.map((d) => d.beloteForgottenBy!)),
      alert: forgets.length > 0,
      details: [],
    },
    { title: 'Plus grosse donne', alert: false, ...biggestDealFact(biggestDeal(list), teamName, nameOf) },
    { title: 'Coinches', alert: false, ...coinchesFact(game.coinches.value, nameOf) },
  ]
})
</script>

<template>
  <div class="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12">
    <section class="lg:col-span-2">
      <SubTabs v-model="gameView" :options="SUB_TABS_GAME" class="mt-3" />

      <!-- While a game is read, the scoreboard keeps its place: nothing jumps when it arrives -->
      <div class="mt-4 flex items-end gap-3" :class="{ invisible: pending }">
        <div>
          <p class="text-[13px] tracking-widest text-gold">NOUS</p>
          <p class="font-display text-5xl leading-none">{{ us }}</p>
        </div>
        <p class="pb-1 text-2xl leading-none text-dusk">·</p>
        <div>
          <p class="text-[13px] tracking-widest text-them">EUX</p>
          <p class="font-display text-5xl leading-none text-mist">{{ them }}</p>
        </div>
        <p class="ml-auto text-right text-[13px] text-sage">
          {{ dealsPlayedCount }} donne{{ dealsPlayedCount > 1 ? 's' : '' }}<br />objectif {{ target
          }}<template v-if="blitz"> · blitz</template>
        </p>
      </div>
    </section>

    <section v-if="pending" class="min-h-[60vh] lg:col-span-2">
      <slot name="pending" />
    </section>
    <template v-else>
      <section v-if="gameView === 'score'">
        <h2 class="mt-6 text-[15px] font-semibold">Évolution du score</h2>
        <p class="text-[13px] text-sage">
          Cumul après chaque donne. Sur la ligne du camp qui a pris, point
          <b class="font-semibold text-[#7cc4a4]">vert</b> : contrat réussi ;
          <b class="font-semibold text-[#f0a293]">rouge</b> : contrat chuté.
        </p>
        <!-- A single point is not a curve: wait for the first deal -->
        <p v-if="scoreCurve.length < 2" class="mt-2 text-[15px] text-sage">Aucune donne terminée.</p>
        <template v-else>
          <!-- A four-digit axis label and the end labels may reach into the side margin. -->
          <svg
            viewBox="0 0 360 170"
            class="mt-2 w-full overflow-visible lg:max-w-[640px]"
            role="img"
            aria-label="Évolution du score"
          >
            <g stroke="rgba(255,255,255,.08)" stroke-width="1">
              <line v-for="p in curve.tiers" :key="p.v" x1="34" :y1="p.y" x2="300" :y2="p.y" />
            </g>
            <text
              v-for="p in curve.tiers"
              :key="`t${p.v}`"
              x="28"
              :y="p.y + 3"
              text-anchor="end"
              font-size="12.5"
              fill="#8fb3a4"
            >
              {{ p.v }}
            </text>
            <!-- Deal numbers under the axis; deal 0 is the starting point -->
            <text
              v-for="d in curve.deals"
              :key="`d${d.i}`"
              :x="d.x"
              y="156"
              text-anchor="middle"
              font-size="12"
              fill="#8fb3a4"
            >
              {{ d.n }}
            </text>
            <text x="165" y="168" text-anchor="middle" font-size="9.5" fill="#6f8f82">donne</text>
            <polyline
              :points="curve.us"
              fill="none"
              :stroke="GOLD"
              stroke-width="2"
              stroke-linejoin="round"
            />
            <polyline
              :points="curve.them"
              fill="none"
              :stroke="BLUE"
              stroke-width="2"
              stroke-linejoin="round"
            />
            <!-- A point that tells a contract is larger, ringed so that it stands out of its line -->
            <template
              v-for="l in [
                { points: curve.pointsUs, team: GOLD },
                { points: curve.pointsThem, team: BLUE },
              ]"
              :key="l.team"
            >
              <circle
                v-for="(p, i) in l.points"
                :key="i"
                :cx="p.x"
                :cy="p.y"
                :r="p.mark ? 3.6 : 2.2"
                :fill="p.mark?.fill ?? l.team"
                :stroke="p.mark ? GRID_SURFACE : 'none'"
                stroke-width="1.2"
              >
                <title v-if="p.mark">{{ p.mark.title }}</title>
              </circle>
            </template>
            <text
              v-for="l in curve.labels"
              :key="l.key"
              :x="l.x"
              :y="l.y"
              text-anchor="middle"
              font-size="10"
              font-weight="600"
              :fill="l.us ? GOLD : BLUE"
            >
              {{ l.v }}
            </text>
            <template v-if="curve.end">
              <text :x="curve.end.x" :y="curve.end.yUs + 3.5" font-size="12.5" font-weight="700" :fill="GOLD">
                {{ `Nous ${curve.end.us}` }}
              </text>
              <text
                :x="curve.end.x"
                :y="curve.end.yThem + 3.5"
                font-size="12.5"
                font-weight="700"
                :fill="BLUE"
              >
                {{ `Eux ${curve.end.them}` }}
              </text>
            </template>
          </svg>
          <div class="flex gap-4 text-[13px] text-mist">
            <span class="flex items-center gap-1.5"><span class="h-0.5 w-3 bg-gold"></span>Nous</span>
            <span class="flex items-center gap-1.5"><span class="h-0.5 w-3 bg-them"></span>Eux</span>
          </div>
        </template>
      </section>

      <section v-if="gameView === 'score'">
        <StatsTitle class="mt-6 text-[15px] font-semibold" title="Momentum" help="momentum" />
        <p class="mb-2 text-[13px] text-sage">
          Points gagnés par donne, en cascade : chaque barre part de la fin de la précédente, vers le haut
          pour nous, vers le bas pour eux. <b class="font-semibold text-[#7cc4a4]">Verte</b> : contrat réussi
          ; <b class="font-semibold text-[#f0a293]">rouge</b> : contrat chuté, les points vont à l'autre
          équipe.
        </p>
        <!-- Each bar carries its points, so that nothing has to be guessed -->
        <div v-if="momentum.barItems.length">
          <div class="relative mt-2" :style="{ height: `${MOMENTUM_HEIGHT}px` }">
            <div class="absolute inset-x-0 h-px bg-white/20" :style="{ top: `${momentum.zeroY}px` }"></div>
            <div class="absolute inset-0 flex gap-1">
              <div
                v-for="(b, i) in momentum.barItems"
                :key="b.deal"
                class="relative max-w-12 grow"
                :title="`Donne ${b.deal} : ${b.points} points pour ${b.us ? 'nous' : 'eux'}, ${
                  b.fell ? `sur la chute ${b.us ? 'adverse' : 'de notre contrat'}` : 'contrat réussi'
                }`"
              >
                <div
                  class="absolute left-[12.5%] w-3/4 rounded-sm"
                  :style="{
                    top: `${b.top}px`,
                    height: `${b.height}px`,
                    background: b.fell ? SHADE_HUES.red : SHADE_HUES.green,
                  }"
                ></div>
                <!-- A thin line from the end of the bar to the start of the next one, across the gap -->
                <div
                  v-if="i < momentum.barItems.length - 1"
                  class="absolute left-[87.5%] h-px w-[calc(25%+4px)] bg-white/50"
                  :style="{ top: `${b.end}px` }"
                ></div>
                <span
                  class="absolute inset-x-0 text-center text-[12px] font-semibold tabular-nums"
                  :class="b.us ? 'text-gold' : 'text-them'"
                  :style="b.us ? { top: `${b.top - 18}px` } : { top: `${b.top + b.height + 2}px` }"
                  >{{ b.points }}</span
                >
              </div>
            </div>
          </div>
          <!-- The deal axis, under a line that separates it from the points of the bars -->
          <div class="flex gap-1 border-t border-white/12 pt-1">
            <span
              v-for="b in momentum.barItems"
              :key="b.deal"
              class="max-w-12 grow text-center text-[12px] tabular-nums text-sage"
              >{{ b.shown ? b.deal : '' }}</span
            >
          </div>
          <p class="mt-0.5 text-center text-[11px] text-dusk">donne</p>
        </div>
        <p v-else class="text-[15px] text-sage">Aucune donne terminée.</p>
      </section>

      <section v-if="gameView === 'score'">
        <StatsTitle class="mt-6 mb-1 text-[15px] font-semibold" title="Les prises" help="prises" />
        <!-- Headers, so that the average bid column reads as one -->
        <div
          class="flex items-center gap-2.5 border-b border-white/15 pb-1 text-[12px] tracking-wider text-dusk uppercase"
        >
          <span class="w-16">Joueur</span>
          <span class="w-12">Prises</span>
          <span class="grow">Résultats</span>
          <span class="w-[72px] text-right whitespace-nowrap">Ench. moy.</span>
          <span class="w-12 text-right">Bilan</span>
        </div>
        <div v-for="p in takes" :key="p.id" class="flex items-center gap-2.5 border-b border-white/8 py-2">
          <span class="w-16 text-[15px] font-semibold">{{ p.name }}</span>
          <span class="w-12 text-[15px] tabular-nums text-mist">{{ p.takes }}</span>
          <span class="flex grow gap-1">
            <span
              v-for="(ok, i) in p.outcomes"
              :key="i"
              class="size-4 rounded-[3px]"
              role="img"
              :style="{ background: ok ? SHADE_HUES.green : SHADE_HUES.red }"
              :title="ok ? 'contrat réussi' : 'contrat chuté'"
              :aria-label="ok ? 'contrat réussi' : 'contrat chuté'"
            ></span>
          </span>
          <span class="w-[72px] text-right text-[14px] tabular-nums text-sage">{{ p.bidEntry ?? '—' }}</span>
          <span class="w-12 text-right text-[15px] font-bold tabular-nums" :style="{ color: p.color }">
            {{ p.balance > 0 ? '+' : '' }}{{ p.balance }}
          </span>
        </div>
        <p class="mt-2 text-[13px] leading-relaxed text-dusk">
          <b class="font-semibold text-[#7cc4a4]">Vert</b> : contrat réussi ;
          <b class="font-semibold text-[#f0a293]">rouge</b> : contrat chuté. Le bilan est ce que la prise a
          rapporté à son camp, moins ce qu'elle a offert en chutant. Pas de pourcentage sur si peu de donnes.
        </p>
      </section>

      <template v-if="gameView === 'bidding'">
        <StatsBidding
          :players="gamePlayers"
          :colors="gamePlayerColors"
          :calls="gameCalls"
          :takes="gameTakes"
          :bidding="gameBidding"
          phone
        />
        <StatsSituations :players="gamePlayers" :colors="gamePlayerColors" :bidding="gameBidding" phone />
        <StatsGaps :players="gamePlayers" :colors="gamePlayerColors" :gaps="gameGaps" />
      </template>

      <template v-if="gameView === 'playing'">
        <StatsGameFinesses phone />
        <StatsTimes :players="gamePlayers" :colors="gamePlayerColors" :times="gameTimes" />
      </template>
      <section v-if="gameView === 'deals'" class="lg:col-span-2">
        <h2 class="mt-6 mb-2 text-[15px] font-semibold">Ce qui s'est passé</h2>
        <div class="grid grid-cols-2 gap-2.5">
          <div
            v-for="f in playedTricks"
            :key="f.title"
            class="rounded-xl border border-white/8 bg-white/5 px-3.5 py-3"
          >
            <p class="text-[13px] text-sage">{{ f.title }}</p>
            <p class="mt-1 text-[15px] font-semibold" :class="f.alert ? 'text-red-card' : 'text-ivory'">
              {{ f.value }}
            </p>
            <p v-for="d in f.details" :key="d" class="mt-0.5 text-[13px] leading-snug text-mist">{{ d }}</p>
          </div>
        </div>
      </section>
      <StatsDeals v-if="gameView === 'deals'" class="lg:col-span-2" />
    </template>
  </div>
</template>
