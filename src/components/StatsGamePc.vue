<script setup lang="ts">
import StatsBidding from './StatsBidding.vue'
import StatsTitle from './StatsTitle.vue'
import StatsGaps from './StatsGaps.vue'
import StatsTimes from './StatsTimes.vue'
import StatsDeals from './StatsDeals.vue'
import StatsGameFinesses from './StatsGameFinesses.vue'
import StatsSituations from './StatsSituations.vue'
/**
 * The "Partie" view on a large screen, for the game in progress or a finished game read
 * back: the validated mockup "Stats, partie en cours, ordinateur". Drawn for 1920 px wide;
 * the parent scales it to the screen.
 */
import { computed } from 'vue'
import { type PlayerId, partnerOf, teamOfPlayer } from '../game/players'
import { GRID_SURFACE, SHADE_HUES } from '../game/gridShade'
import { nameOf } from '../stores/roster'
import { balance, biggestDeal, cascade, averageBid, teamTallies } from '../game/stats'
import { injectGameView } from '../composables/useGameView'
import { biggestDealFact, coinchesFact } from './gameFacts'

const game = injectGameView()

const GOLD = '#d9a441'
const BLUE = '#7fa8c9'
const RED_INK = '#e2564a'
const LIGHT = '#cfe0d8'

const usTeam = game.us
const themTeam = game.them
const seating = game.seating
const colorOf = (p: PlayerId): string => (teamOfPlayer(p, seating.value) === usTeam.value ? GOLD : BLUE)
const name = (p: PlayerId): string => nameOf(p)

const us = computed(() => game.scores.value[usTeam.value])
const them = computed(() => game.scores.value[themTeam.value])

/** Les joueurs de chaque camp, pour l'en-tête et le tableau par équipe. */
const teamName = (team: 0 | 1): string => game.teamPlayers(team).map(name).join(' & ')
const dealsPlayedCount = game.dealsPlayed
const scoreCurve = game.scoreCurve

/**
 * The points of the score curve that tell a contract: green when it was made, red when it
 * failed, on the line of the team that took. The lines keep the colours of the teams.
 */
const MARK_HUE = { made: SHADE_HUES.green, down: SHADE_HUES.red }
const MARK_WORDS = { made: 'contrat réussi', down: 'contrat chuté' }
function markOf(deal: number, team: 0 | 1) {
  const mark = game.takeMark(deal, team)
  const side = team === usTeam.value ? 'nous' : 'eux'
  return mark && { fill: MARK_HUE[mark], title: `Donne ${deal} : ${MARK_WORDS[mark]} par ${side}` }
}

// --- Évolution du score : repère de 900 × 250, comme la maquette
const curve = computed(() => {
  const points = scoreCurve.value
  const n = Math.max(1, points.length - 1)
  const ceiling = Math.max(160, ...points.map((p) => Math.max(...p.scores)))
  const max = Math.ceil(ceiling / 160) * 160
  const X0 = 40
  const X1 = 886
  const Y0 = 230
  // Room above the highest point for the label of a team that ends at the very top.
  const Y1 = 30
  const x = (i: number) => X0 + (i * (X1 - X0)) / n
  const y = (v: number) => Y0 - (v / max) * (Y0 - Y1)
  const row = (t: 0 | 1) => points.map((p, i) => `${x(i).toFixed(1)},${y(p.scores[t]).toFixed(1)}`).join(' ')
  const end = points.at(-1)
  const last = points.length - 1
  // Étiquettes de fin à gauche du dernier point, comme la maquette : celle du camp en
  // tête au-dessus de sa courbe, l'autre en dessous, pour qu'elles ne se croisent jamais.
  const yU = end ? y(end.scores[usTeam.value]) : Y0
  const yT = end ? y(end.scores[themTeam.value]) : Y0
  const usOnTop = end ? end.scores[usTeam.value] >= end.scores[themTeam.value] : true
  const step = max / 4
  // Le score au-dessus de chaque point, pour l'équipe qui a marqué sur la donne.
  const teamsOf = [usTeam.value, themTeam.value] as const
  const labels = points.flatMap((p, i) => {
    if (i === 0 || i === last) return []
    return teamsOf
      .filter((t) => p.scores[t] !== points[i - 1].scores[t])
      .map((t) => ({
        key: `${i}-${t}`,
        x: x(i),
        y: y(p.scores[t]) - 8,
        v: p.scores[t],
        us: t === usTeam.value,
      }))
  })
  // L'axe des donnes : un numéro par point, un sur deux au-delà de vingt.
  const every = points.length > 21 ? 2 : 1
  const axis = points.map((p, i) => ({ i, n: p.deal, x: x(i) })).filter((d) => d.i > 0 && d.i % every === 0)
  // The last deal has larger points, drawn apart.
  const dots = points.flatMap((p, i) =>
    i === 0 || i === last
      ? []
      : teamsOf.map((t) => ({
          key: `d${i}-${t}`,
          x: x(i),
          y: y(p.scores[t]),
          us: t === usTeam.value,
          mark: markOf(p.deal, t),
        })),
  )
  return {
    labels,
    axis,
    dots,
    grid: [0, 1, 2, 3, 4].map((k) => ({ v: k * step, y: y(k * step) })),
    us: row(usTeam.value),
    them: row(themTeam.value),
    endUs: {
      mark: end ? markOf(end.deal, usTeam.value) : null,
      x: x(last),
      y: yU,
      lx: x(last) - 66,
      ly: usOnTop ? yU - 10 : yU + 18,
    },
    endThem: {
      mark: end ? markOf(end.deal, themTeam.value) : null,
      x: x(last),
      y: yT,
      lx: x(last) - 62,
      ly: usOnTop ? yT + 18 : yT - 10,
    },
  }
})

// --- Momentum en cascade : chaque barre part de la fin de la précédente
const MOMENTUM_HEIGHT = 240
/** La place des points au bout des barres, en haut et en bas : ils débordaient sur l'axe. */
const LABEL_ROOM = 20
const momentum = computed(() => {
  const c = cascade(game.momentumBars.value, usTeam.value)
  const hi = Math.max(0, ...c.map((b) => Math.max(b.before, b.after)))
  const lo = Math.min(0, ...c.map((b) => Math.min(b.before, b.after)))
  const span = MOMENTUM_HEIGHT - 2 * LABEL_ROOM
  const y = (v: number) => LABEL_ROOM + ((hi - v) / Math.max(1, hi - lo)) * span
  return {
    zeroY: y(0),
    barItems: c.map((b) => {
      const top = y(Math.max(b.before, b.after))
      return {
        n: String(b.deal),
        us: b.us,
        fell: b.fell,
        points: b.points,
        top: top,
        end: y(b.after),
        height: Math.max(2, y(Math.min(b.before, b.after)) - top),
        title: `Donne ${b.deal} : ${b.points} points pour ${b.us ? 'nous' : 'eux'}, ${
          b.fell ? `sur la chute ${b.us ? 'adverse' : 'de notre contrat'}` : 'contrat réussi'
        }`,
      }
    }),
  }
})

// --- Par équipe
const TEAM_HEADS: { label: string; title?: string }[] = [
  { label: 'DONNES GAGN.' },
  { label: 'PRISES' },
  { label: 'RÉUSSIES' },
  { label: 'ENCH. MOY', title: 'sur les contrats chiffrés, capots et générales à part' },
  { label: 'COINCHES', title: 'gagnées / posées, sans les coinches de désespoir ni les surcoinches' },
  { label: '★' },
  { label: 'SCORE' },
]
const teams = computed(() => {
  const t = teamTallies(game.dealSummaries.value, seating.value)
  return ([usTeam.value, themTeam.value] as const).map((team) => {
    const e = t[team]
    const b = game.teamBidding.value[team]
    return {
      name: `${team === usTeam.value ? 'Nous' : 'Eux'} — ${teamName(team)}`,
      color: team === usTeam.value ? GOLD : BLUE,
      cells: [
        String(e.dealsWon),
        String(e.takes),
        String(e.made),
        e.averageBid === null ? '—' : String(e.averageBid),
        b.coinches ? `${b.coinchesWon}/${b.coinches}` : '—',
        String(e.shameStars),
        String(game.scores.value[team]),
      ],
    }
  })
})

// --- Par joueur
const takes = computed(() =>
  seating.value
    .map((p) => {
      const t = game.playerTallies.value.get(p)
      const outcomes = game.dealSummaries.value
        .filter((d) => d.taker === p && d.status !== null)
        .map((d) => d.status !== 'down')
      const b = t ? balance(t) : 0
      return {
        id: p,
        name: name(p),
        takes: t?.takes ?? 0,
        outcomes,
        bidEntry: t ? (averageBid(t) ?? '—') : '—',
        balance: `${b > 0 ? '+' : b < 0 ? '−' : ''}${Math.abs(b)}`,
        rawBalance: b,
        color: colorOf(p),
      }
    })
    .sort((a, b) => b.rawBalance - a.rawBalance),
)

// --- Ce qui s'est passé
const playedTricks = computed(() => {
  const list = game.dealSummaries.value.filter((d) => d.status !== null)
  const shameStars = list.filter((d) => d.shameStar)
  const forgets = list.filter((d) => d.beloteForgottenBy)
  const biggest = biggestDealFact(biggestDeal(list), teamName, name)
  const coinches = coinchesFact(game.coinches.value, name)
  return [
    {
      title: shameStars.length > 1 ? 'Étoiles de la honte' : 'Étoile de la honte',
      // DEC-8 — l'étoile revient à l'équipe du preneur.
      value: shameStars.length
        ? shameStars
            .map((d) => `${name(d.shameStar!)} & ${name(partnerOf(d.shameStar!, seating.value))}`)
            .join(', ')
        : 'aucune',
      color: shameStars.length ? RED_INK : LIGHT,
      details: [shameStars.map((d) => `capot à la donne ${d.dealNumber}, annoncé ${d.value}`).join(' · ')],
    },
    {
      title: forgets.length > 1 ? 'Belotes oubliées' : 'Belote oubliée',
      value: forgets.length ? forgets.map((d) => name(d.beloteForgottenBy!)).join(', ') : 'aucune',
      color: forgets.length ? RED_INK : LIGHT,
      details: [forgets.map((d) => `20 points laissés donne ${d.dealNumber}`).join(' · ')],
    },
    { title: 'Plus grosse donne', color: GOLD, ...biggest },
    { title: 'Coinches', color: LIGHT, ...coinches },
  ].map((f) => ({ ...f, details: f.details.filter(Boolean) }))
})

// --- The sub-tabs: bidding, play and deals, as on a phone.
defineProps<{ view: string }>()
const gamePlayers = game.players
const gamePlayerColors = game.playerColors
const gameCalls = game.calls
const gameBidding = game.bidding
const gameTakes = game.tierTakes
const gameGaps = game.gaps
const gameTimes = game.times
</script>

<template>
  <div class="mt-[26px] grid grid-cols-2 items-start gap-x-10">
    <template v-if="view === 'score'">
      <section>
        <div class="flex items-baseline gap-3.5">
          <div>
            <p class="text-[11px] tracking-[.1em] text-gold">NOUS</p>
            <p class="mt-0.5 font-display text-[46px] leading-none">{{ us }}</p>
          </div>
          <p class="text-[22px] text-dusk">·</p>
          <div>
            <p class="text-[11px] tracking-[.1em] text-them">EUX</p>
            <p class="mt-0.5 font-display text-[46px] leading-none text-mist">{{ them }}</p>
          </div>
        </div>

        <h2 class="mt-[22px] mb-0.5 text-[13px] font-semibold">Évolution du score</h2>
        <p class="mb-2 text-[11px] text-sage">
          Cumul après chaque donne. Sur la ligne du camp qui a pris, point
          <b class="font-semibold text-[#7cc4a4]">vert</b> : contrat réussi ;
          <b class="font-semibold text-[#f0a293]">rouge</b> : contrat chuté.
        </p>
        <p v-if="scoreCurve.length < 2" class="text-sm text-sage">Aucune donne terminée.</p>
        <svg
          v-else
          viewBox="0 0 900 270"
          width="100%"
          height="270"
          role="img"
          :aria-label="`Évolution du score : Nous ${us}, Eux ${them} après ${dealsPlayedCount} donnes`"
        >
          <g stroke="rgba(255,255,255,.08)" stroke-width="1">
            <line v-for="g in curve.grid" :key="g.v" x1="34" :y1="g.y" x2="886" :y2="g.y" />
          </g>
          <text
            v-for="g in curve.grid"
            :key="`t${g.v}`"
            x="28"
            :y="g.y + 4"
            text-anchor="end"
            font-size="11"
            fill="#6f8f82"
          >
            {{ g.v }}
          </text>
          <polyline
            :points="curve.us"
            fill="none"
            :stroke="GOLD"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          <polyline
            :points="curve.them"
            fill="none"
            :stroke="BLUE"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          <!-- A point that tells a contract is larger, ringed so that it stands out of its line -->
          <circle
            v-for="d in curve.dots"
            :key="d.key"
            :cx="d.x"
            :cy="d.y"
            :r="d.mark ? 5 : 3"
            :fill="d.mark?.fill ?? (d.us ? GOLD : BLUE)"
            :stroke="d.mark ? GRID_SURFACE : 'none'"
            stroke-width="2"
          >
            <title v-if="d.mark">{{ d.mark.title }}</title>
          </circle>
          <text
            v-for="l in curve.labels"
            :key="l.key"
            :x="l.x"
            :y="l.y"
            text-anchor="middle"
            font-size="11"
            font-weight="600"
            :fill="l.us ? GOLD : BLUE"
          >
            {{ l.v }}
          </text>
          <text
            v-for="d in curve.axis"
            :key="`a${d.i}`"
            :x="d.x"
            y="250"
            text-anchor="middle"
            font-size="11"
            fill="#6f8f82"
          >
            {{ d.n }}
          </text>
          <text x="463" y="266" text-anchor="middle" font-size="10" fill="#4f6f62">donne</text>
          <circle
            v-for="e in [
              { ...curve.endUs, team: GOLD },
              { ...curve.endThem, team: BLUE },
            ]"
            :key="e.team"
            :cx="e.x"
            :cy="e.y"
            :r="e.mark ? 6 : 5"
            :fill="e.mark?.fill ?? e.team"
            :stroke="GRID_SURFACE"
            stroke-width="2"
          >
            <title v-if="e.mark">{{ e.mark.title }}</title>
          </circle>
          <text :x="curve.endUs.lx" :y="curve.endUs.ly" font-size="13" font-weight="700" :fill="GOLD">
            {{ `Nous ${us}` }}
          </text>
          <text :x="curve.endThem.lx" :y="curve.endThem.ly" font-size="13" font-weight="700" :fill="BLUE">
            {{ `Eux ${them}` }}
          </text>
        </svg>

        <StatsTitle class="mt-4 mb-0.5 text-[13px] font-semibold" title="Momentum" help="momentum" />
        <p class="mb-2 text-[11px] text-sage">
          Points gagnés par donne, en cascade : chaque barre part de la fin de la précédente, vers le haut
          pour nous, vers le bas pour eux. <b class="font-semibold text-[#7cc4a4]">Verte</b> : contrat réussi
          ; <b class="font-semibold text-[#f0a293]">rouge</b> : contrat chuté, les points vont à l'autre
          équipe.
        </p>
        <p v-if="!momentum.barItems.length" class="text-sm text-sage">Aucune donne terminée.</p>
        <div v-else>
          <div class="relative mt-2" :style="{ height: `${MOMENTUM_HEIGHT}px` }">
            <!-- Le zéro : au-dessus, nous menons ; en dessous, eux -->
            <div class="absolute inset-x-0 h-px bg-white/18" :style="{ top: `${momentum.zeroY}px` }"></div>
            <div class="absolute inset-0 flex gap-1">
              <div
                v-for="(b, i) in momentum.barItems"
                :key="b.n"
                class="relative max-w-[88px] grow"
                :title="b.title"
              >
                <div
                  class="absolute left-[15%] w-[70%] rounded-sm"
                  :style="{
                    top: `${b.top}px`,
                    height: `${b.height}px`,
                    background: b.fell ? SHADE_HUES.red : SHADE_HUES.green,
                  }"
                ></div>
                <!-- A thin line from the end of the bar to the start of the next one, across the gap -->
                <div
                  v-if="i < momentum.barItems.length - 1"
                  class="absolute left-[85%] h-px w-[calc(30%+4px)] bg-white/50"
                  :style="{ top: `${b.end}px` }"
                ></div>
                <!-- Les points au bout de la barre : au-dessus quand elle monte, dessous quand elle descend -->
                <span
                  class="absolute inset-x-0 text-center text-[11px] font-semibold tabular-nums"
                  :class="b.us ? 'text-gold' : 'text-them'"
                  :style="b.us ? { top: `${b.top - 17}px` } : { top: `${b.top + b.height + 3}px` }"
                  >{{ b.points }}</span
                >
              </div>
            </div>
          </div>
          <div class="flex gap-1 border-t border-white/12 pt-1">
            <span
              v-for="b in momentum.barItems"
              :key="b.n"
              class="max-w-[88px] grow text-center text-[11px] tabular-nums text-dusk"
              >{{ b.n }}</span
            >
          </div>
          <p class="mt-0.5 text-center text-[10px] text-dusk">donne</p>
        </div>
      </section>

      <section>
        <h2 class="mb-2.5 text-[13px] font-semibold">Par équipe</h2>
        <table class="w-full border-collapse text-[13px]">
          <thead>
            <tr class="text-left text-[11px] tracking-[.06em] text-sage">
              <th class="pr-[18px] pb-2 font-semibold">ÉQUIPE</th>
              <th
                v-for="c in TEAM_HEADS"
                :key="c.label"
                class="pb-2 text-right font-semibold [&:not(:last-child)]:pr-[18px]"
                :title="c.title"
              >
                {{ c.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in teams" :key="e.name" class="border-t border-white/7">
              <td class="py-[11px] pr-[18px] font-semibold" :style="{ color: e.color }">{{ e.name }}</td>
              <td
                v-for="(v, i) in e.cells"
                :key="i"
                class="py-[11px] text-right text-mist tabular-nums [&:not(:last-child)]:pr-[18px]"
              >
                {{ v }}
              </td>
            </tr>
          </tbody>
        </table>
        <p class="mt-2.5 mb-[22px] text-[11px] leading-normal text-dusk">
          Enchère moyenne : sur les contrats chiffrés, capots et générales à part. Coinches : gagnées /
          posées, sans les coinches de désespoir ; les surcoinches sont dans l'onglet Enchères.
        </p>

        <h2 class="mb-2.5 text-[13px] font-semibold">Par joueur, donne par donne</h2>
        <table class="w-full border-collapse text-[13px]">
          <thead>
            <tr class="text-left text-[11px] tracking-[.06em] text-sage">
              <th class="pr-[18px] pb-2 font-semibold">JOUEUR</th>
              <th class="pr-[18px] pb-2 text-right font-semibold">PRISES</th>
              <th class="pr-[18px] pb-2 font-semibold">RÉSULTAT</th>
              <th class="pr-[18px] pb-2 text-right font-semibold">ENCHÈRE MOY.</th>
              <th class="pb-2 text-right font-semibold">BILAN</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in takes" :key="p.id" class="border-t border-white/7">
              <td class="py-[11px] pr-[18px] font-semibold">{{ p.name }}</td>
              <td class="py-[11px] pr-[18px] text-right text-mist tabular-nums">{{ p.takes }}</td>
              <td class="py-[11px] pr-[18px]">
                <span class="flex gap-1">
                  <span
                    v-for="(ok, i) in p.outcomes"
                    :key="i"
                    class="size-[17px] rounded-[3px]"
                    role="img"
                    :style="{ background: ok ? SHADE_HUES.green : SHADE_HUES.red }"
                    :title="ok ? 'contrat réussi' : 'contrat chuté'"
                    :aria-label="ok ? 'contrat réussi' : 'contrat chuté'"
                  ></span>
                </span>
              </td>
              <td class="py-[11px] pr-[18px] text-right text-mist tabular-nums">{{ p.bidEntry }}</td>
              <td class="py-[11px] text-right font-bold tabular-nums" :style="{ color: p.color }">
                {{ p.balance }}
              </td>
            </tr>
          </tbody>
        </table>
        <p class="mt-2.5 text-[11px] leading-normal text-dusk">
          <b class="font-semibold text-[#7cc4a4]">Vert</b> : contrat réussi ;
          <b class="font-semibold text-[#f0a293]">rouge</b> : contrat chuté. Aucun pourcentage : sur deux ou
          trois prises, un ratio ne dit rien.
        </p>
      </section>
    </template>

    <template v-else-if="view === 'bidding'">
      <div class="col-span-2">
        <StatsBidding
          :players="gamePlayers"
          :colors="gamePlayerColors"
          :calls="gameCalls"
          :takes="gameTakes"
          :bidding="gameBidding"
        />
        <StatsSituations :players="gamePlayers" :colors="gamePlayerColors" :bidding="gameBidding" />
        <StatsGaps :players="gamePlayers" :colors="gamePlayerColors" :gaps="gameGaps" />
      </div>
    </template>

    <template v-else-if="view === 'playing'">
      <div class="col-span-2">
        <StatsGameFinesses />
        <StatsTimes :players="gamePlayers" :colors="gamePlayerColors" :times="gameTimes" />
      </div>
    </template>

    <div v-else class="col-span-2">
      <section>
        <h2 class="mb-2.5 text-[15px] font-semibold">Ce qui s'est passé</h2>
        <div class="grid grid-cols-4 gap-2.5">
          <div
            v-for="f in playedTricks"
            :key="f.title"
            class="rounded-[10px] border border-white/8 bg-white/4 px-3.5 py-3"
          >
            <p class="text-[11px] text-sage">{{ f.title }}</p>
            <p class="mt-1 text-[15px] font-semibold" :style="{ color: f.color }">{{ f.value }}</p>
            <p v-for="d in f.details" :key="d" class="mt-0.5 text-xs text-mist">{{ d }}</p>
          </div>
        </div>
      </section>
      <StatsDeals />
    </div>
  </div>
</template>
