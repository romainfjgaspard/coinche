<script setup lang="ts">
import { onMounted } from 'vue'
import { globalCalls, globalGaps, globalRoles, globalTimes } from '../game/statsGlobal'
import { colorsOf } from '../composables/playerColors'
import { useArchiveFilter } from '../composables/useArchiveFilter'
import StatsBidding from './StatsBidding.vue'
import StatsTitle from './StatsTitle.vue'
import StatsGaps from './StatsGaps.vue'
import StatsTimes from './StatsTimes.vue'
import StatsGames from './StatsGames.vue'
import StatsLevel from './StatsLevel.vue'
import StatsLines from './StatsLines.vue'
import StatsPodium from './StatsPodium.vue'
import StatsTiers from './StatsTiers.vue'
/**
 * Statistiques de toutes les parties, sur grand écran — la maquette validée
 * « Stats — toutes les parties — ordinateur ». Dessinée pour 1920 px ; le parent la
 * met à l'échelle de l'écran.
 */
import { duration } from '../game/display'
import { computed } from 'vue'
import type { PlayerId } from '../game/players'
import { nameOf } from '../stores/roster'
import { pairKey, duoStats, playersOf, playerStats } from '../game/statsGlobal'
import { SCALE } from '../game/strength'
import type { Archive } from '../game/archive'

const props = defineProps<{ archives: Archive[]; view: string }>()

// --- Enchères, temps et parties : les mêmes sections que sur téléphone, sur deux colonnes.
const thePlayers = computed(() => playersOf(props.archives))
const playerColors = computed(() => colorsOf(thePlayers.value))
const calls = computed(() => globalCalls(props.archives))
const roles = computed(() => globalRoles(props.archives))
const gaps = computed(() => globalGaps(props.archives))
const times = computed(() => globalTimes(props.archives))
const { unfinished, loadUnfinished } = useArchiveFilter()
onMounted(() => {
  void loadUnfinished()
})

const GOLD = '#d9a441'
const GOOD = '#52a884'
const BAD = '#cc6b4a'
const LIGHT = '#cfe0d8'

const name = (p: PlayerId): string => nameOf(p)
const pairName = (p: readonly PlayerId[]): string => p.map(name).join(' & ')
const rate = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))
/** Un nombre à une décimale, virgule française, signe toujours écrit. */
const signed = (v: number): string =>
  v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}`

const duos = computed(() => duoStats(props.archives))
const players = computed(() => playerStats(props.archives))

// --- Duos et joueurs : le classement et le tableau, les mêmes colonnes pour les deux
const duoRows = computed(() =>
  duos.value.map((d) => ({ key: pairKey(d.pair), name: pairName(d.pair), line: d })),
)
const playerRows = computed(() =>
  players.value.map((j) => ({ key: j.player, name: name(j.player), line: j })),
)

// --- Belotes, impasses et étoiles
const details = computed(() =>
  players.value.map((j) => {
    const success = j.finesses ? rate(j.finessesWon, j.finesses) : null
    return {
      name: name(j.player),
      rows: [
        { what: 'Belotes annoncées', value: String(j.belotesDeclared), color: LIGHT },
        {
          what: 'Belotes oubliées',
          value: String(j.belotesForgotten),
          color: j.belotesForgotten ? BAD : LIGHT,
        },
        { what: 'Impasses tentées', value: String(j.finesses), color: LIGHT },
        {
          what: 'Impasses réussies',
          value: success === null ? '—' : `${success} %`,
          color: success === null ? LIGHT : success >= 55 ? GOOD : success < 45 ? BAD : LIGHT,
        },
        { what: 'Étoiles de la honte', value: String(j.shameStars), color: GOLD },
        // Temps mesurés depuis le 24/09/2026 : les parties d'avant n'en ont pas.
        {
          what: "Temps d'annonce",
          value: j.bidTime === null ? '—' : duration(j.bidTime),
          color: LIGHT,
        },
        { what: 'Temps de jeu', value: j.cardTime === null ? '—' : duration(j.cardTime), color: LIGHT },
      ],
    }
  }),
)

const groupRate = computed(() => {
  const t = players.value.reduce((s, j) => ({ r: s.r + j.made, p: s.p + j.takes }), { r: 0, p: 0 })
  return rate(t.r, t.p)
})
// --- Le panache
const panache = computed(() => {
  const withBelote = players.value.filter((j) => j.panache !== null)
  const max = Math.max(10, ...withBelote.map((j) => Math.abs(j.panache!)))
  return [...withBelote]
    .sort((a, b) => b.panache! - a.panache!)
    .map((j) => {
      const share = (Math.abs(j.panache!) / max) * 50
      const positive = j.panache! > 0
      return {
        name: name(j.player),
        fill: positive ? BAD : GOOD,
        left: `${(positive ? 50 : 50 - share).toFixed(1)}%`,
        width: `${share.toFixed(1)}%`,
        value: signed(j.panache!),
      }
    })
})

/** Les titres : qui ose, qui ose trop, qui compte, et le plus beau coup. */
const titles = computed(() => {
  const withBelote = players.value.filter((j) => j.panache !== null && j.takes > 0)
  if (!withBelote.length) return []
  const success = (j: (typeof withBelote)[number]) => rate(j.made, j.takes)
  const bold = [...withBelote].sort((a, b) => b.panache! - a.panache!)
  const out: { title: string; who: string; color: string; detail: string }[] = []
  const panacheCalc = bold.find((j) => j.panache! > 0 && success(j) >= groupRate.value)
  if (panacheCalc) {
    out.push({
      title: 'LE PANACHE',
      who: name(panacheCalc.player),
      color: GOOD,
      detail: `${signed(panacheCalc.panache!)} au-dessus du groupe, et ${success(panacheCalc)} % de réussite quand même`,
    })
  }
  const kamikaze = bold.find((j) => j.panache! > 0 && success(j) < groupRate.value)
  if (kamikaze) {
    out.push({
      title: 'LE KAMIKAZE',
      who: name(kamikaze.player),
      color: BAD,
      detail: `${signed(kamikaze.panache!)} au-dessus du groupe, ${success(kamikaze)} % seulement`,
    })
  }
  const countable = [...withBelote].reverse().find((j) => j.panache! < 0)
  if (countable) {
    out.push({
      title: 'LE COMPTABLE',
      who: name(countable.player),
      color: LIGHT,
      detail: `${signed(countable.panache!)} sous le groupe, mais ${success(countable)} % de réussite`,
    })
  }
  // La prise du siècle : le contrat tenu le plus haut au regard de la main.
  let century: { player: PlayerId; value: number; strength: number; date: number } | null = null
  for (const a of props.archives) {
    for (const [p, j] of Object.entries(a.players)) {
      for (const d of j.detail) {
        if (!d.isMade || d.strength === null || d.capot) continue
        const boldness = d.value - 8 * d.strength
        if (!century || boldness > century.value - 8 * century.strength) {
          century = { player: p, value: d.value, strength: d.strength, date: a.finishedAt }
        }
      }
    }
  }
  if (century) {
    const dayOf = new Date(century.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    out.push({
      title: 'LA PRISE DU SIÈCLE',
      who: name(century.player),
      color: GOOD,
      detail: `${century.value} avec une main de force ${century.strength}, réussi le ${dayOf}`,
    })
  }
  return out
})
</script>

<template>
  <div>
    <template v-if="view === 'duos'">
      <StatsPodium :rows="duoRows" kind="duo" />

      <StatsTitle
        class="mt-[26px] mb-[3px] font-display text-xl font-normal"
        title="Duo par duo"
        help="duos"
      />
      <p class="mb-2.5 text-xs text-sage">
        {{
          playersOf(archives).length <= 4
            ? "Les six paires possibles. Chaque paire n'a qu'un adversaire possible : les deux autres joueurs."
            : 'Les paires qui ont joué ensemble.'
        }}
        Les colonnes se trient d'un clic.
      </p>
      <StatsLines :rows="duoRows" kind="duo" />
      <StatsTiers :archives="archives" kind="duo" />
    </template>
    <template v-else-if="view === 'players'">
      <StatsPodium :rows="playerRows" kind="player" />

      <StatsTitle
        class="mt-7 mb-[3px] font-display text-xl font-normal"
        title="Joueur par joueur"
        help="players"
      />
      <p class="mb-2.5 text-xs text-sage">
        {{
          playersOf(archives).length <= 4
            ? "Les quatre jouent toutes les parties : c'est le camp qui change."
            : 'Chacun compte ses propres parties.'
        }}
        Les colonnes se trient d'un clic.
      </p>
      <StatsLines :rows="playerRows" kind="player" />
      <StatsLevel :archives="archives" />

      <StatsTitle
        class="mt-7 mb-2.5 font-display text-xl font-normal"
        title="Belotes, impasses, étoiles et réflexion"
        help="details"
      />
      <div class="grid grid-cols-4 gap-4">
        <div
          v-for="d in details"
          :key="d.name"
          class="rounded-xl border border-white/8 bg-white/4 px-[18px] py-3.5"
        >
          <p class="mb-2.5 text-[15px] font-semibold">{{ d.name }}</p>
          <div v-for="l in d.rows" :key="l.what" class="flex items-baseline gap-2.5 py-[5px]">
            <span class="grow text-xs text-sage">{{ l.what }}</span>
            <span class="text-sm font-semibold whitespace-nowrap tabular-nums" :style="{ color: l.color }">{{
              l.value
            }}</span>
          </div>
        </div>
      </div>

      <StatsTiers :archives="archives" kind="player" />

      <StatsTitle class="mt-9 mb-1 font-display text-xl font-normal" title="Le panache" help="panache" />
      <p class="mb-3.5 text-[13px] text-sage">
        Force de main : +{{ SCALE.trump }} par atout, +{{ SCALE.trumpJack }} pour le valet, +{{
          SCALE.trumpNine
        }}
        pour le 9, +{{ SCALE.sideAce }} par as extérieur, +{{ SCALE.extraTrump }} par atout au-delà du
        quatrième, +{{ SCALE.void }} par chicane. Le panache est l'écart moyen entre ce qu'un joueur annonce
        au-delà du minimum (80, ou 10 de plus que la dernière annonce adverse) et ce que les autres annoncent
        au-delà du minimum avec une main de même force. Capots et générales à part.
      </p>
      <div class="max-w-[720px]">
        <section>
          <h3 class="mb-3 text-[15px] font-semibold">Audacieux ou prudent</h3>
          <p v-if="!panache.length" class="text-sm text-sage">
            Pas encore assez de prises pour comparer les tempéraments.
          </p>
          <div class="flex flex-col gap-2.5">
            <div v-for="p in panache" :key="p.name" class="flex items-center gap-3.5">
              <span class="w-[74px] text-right text-sm font-semibold">{{ p.name }}</span>
              <div class="relative h-[30px] grow">
                <div class="absolute -top-[3px] -bottom-[3px] left-1/2 w-px bg-white/22"></div>
                <div
                  class="absolute top-0 h-[30px] rounded"
                  :style="{ background: p.fill, left: p.left, width: p.width }"
                ></div>
              </div>
              <span class="w-11 text-sm font-bold tabular-nums" :style="{ color: p.fill }">{{
                p.value
              }}</span>
            </div>
          </div>
          <div v-if="panache.length" class="mt-2 ml-[88px] flex justify-between text-[11px] text-dusk">
            <span>plus prudent que le groupe</span>
            <span>plus audacieux</span>
          </div>
          <div class="mt-4 flex flex-col gap-2">
            <div
              v-for="t in titles"
              :key="t.title"
              class="flex items-baseline gap-3 rounded-[10px] border border-white/8 bg-white/4 px-[15px] py-[11px]"
            >
              <span class="w-[140px] text-[12.5px] font-semibold" :style="{ color: t.color }">{{
                t.title
              }}</span>
              <span class="text-sm font-semibold">{{ t.who }}</span>
              <span class="grow text-right text-xs text-sage">{{ t.detail }}</span>
            </div>
          </div>
        </section>
      </div>
    </template>
    <div v-else-if="view === 'bidding'" class="mt-4 grid grid-cols-2 items-start gap-x-10">
      <StatsBidding :players="thePlayers" :colors="playerColors" :calls="calls" :roles="roles" />
      <StatsGaps :players="thePlayers" :colors="playerColors" :gaps="gaps" />
    </div>
    <div v-else-if="view === 'times'" class="mt-4 grid grid-cols-2 items-start gap-x-10">
      <StatsTimes :players="thePlayers" :colors="playerColors" :times="times" />
    </div>
    <div v-else class="mt-4 grid grid-cols-2 items-start gap-x-10">
      <StatsGames :archives="archives" :unfinished="unfinished" />
    </div>

    <p v-if="view === 'duos' || view === 'players'" class="mt-6 text-xs leading-relaxed text-dusk">
      <b class="text-mist">Lecture.</b>
      L'or et le bleu désignent les équipes, jamais la qualité d'un résultat ; le vert et le rouge sont
      réservés aux valeurs, et le signe est toujours écrit. Les pourcentages portent un fond dégradé, d'autant
      plus soutenu que le taux est élevé. « Pire score » remplace le maximum, qui tourne toujours autour de
      1000 puisque la partie s'y arrête. « Bilan » est le net par donne : points marqués en prenant, moins
      points offerts en chutant.
    </p>
  </div>
</template>
