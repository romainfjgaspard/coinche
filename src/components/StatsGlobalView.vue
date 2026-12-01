<script setup lang="ts">
/**
 * Statistiques sur toutes les parties, lues depuis les archives.
 * Les duos, les joueurs, la réussite par palier et le panache.
 */
import { duration } from '../game/display'
import { computed, onMounted } from 'vue'
import type { PlayerId } from '../game/players'
import { nameOf } from '../stores/roster'
import {
  globalCalls,
  pairKey,
  duoStats,
  globalGaps,
  playersOf,
  playerStats,
  globalRoles,
  globalTimes,
} from '../game/statsGlobal'
import { useSession } from '../stores/session'
import { useArchiveFilter } from '../composables/useArchiveFilter'
import { colorsOf } from '../composables/playerColors'
import BotFilter from './BotFilter.vue'
import StatsTitle from './StatsTitle.vue'
import SubTabs from './SubTabs.vue'
import StatsBidding from './StatsBidding.vue'
import StatsGaps from './StatsGaps.vue'
import StatsTimes from './StatsTimes.vue'
import StatsGames from './StatsGames.vue'
import StatsLevel from './StatsLevel.vue'
import StatsLines from './StatsLines.vue'
import StatsPodium from './StatsPodium.vue'
import StatsTiers from './StatsTiers.vue'

const session = useSession()
// Rechargé à chaque ouverture : une partie finie depuis la dernière visite doit apparaître.
onMounted(() => {
  void session.loadArchives()
  void loadUnfinished()
})

const GOOD = '#52a884'
const BAD = '#cc6b4a'
const GOLD = '#d9a441'
const LIGHT = '#cfe0d8'

/**
 * Les parties retenues : sans bot par défaut (un score obtenu avec un partenaire
 * artificiel n'a pas sa place dans les classements), avec bot sur demande, ou les
 * deux. Les bots d'un même niveau n'y font qu'un joueur.
 */
const { archives, unfinished, loadUnfinished } = useArchiveFilter()

const SUB_TABS = [
  { id: 'duos', label: 'Duos' },
  { id: 'players', label: 'Joueurs' },
  { id: 'bidding', label: 'Enchères' },
  { id: 'times', label: 'Temps' },
  { id: 'games', label: 'Parties' },
] as const
/** La page ouverte, tenue par l'écran des stats : elle suit dans l'adresse. */
const view = defineModel<string>('view', { default: 'duos' })

const thePlayers = computed(() => playersOf(archives.value))
const colors = computed(() => colorsOf(thePlayers.value))
const calls = computed(() => globalCalls(archives.value))
const roles = computed(() => globalRoles(archives.value))
const gaps = computed(() => globalGaps(archives.value))
const times = computed(() => globalTimes(archives.value))

const duos = computed(() => duoStats(archives.value))
const players = computed(() => playerStats(archives.value))
const total = computed(() => archives.value.length)

const rate = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))
const name = (p: PlayerId): string => nameOf(p)
const pairName = (p: readonly PlayerId[]): string => p.map(name).join(' & ')

/** Un nombre à une décimale, virgule française, signe toujours écrit — comme sur PC. */
const signed = (v: number): string =>
  v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}`

/** Les lignes des tableaux et du classement : les mêmes colonnes pour un duo et un joueur. */
const duoRows = computed(() =>
  duos.value.map((d) => ({ key: pairKey(d.pair), name: pairName(d.pair), line: d })),
)
const playerRows = computed(() =>
  players.value.map((j) => ({ key: j.player, name: name(j.player), line: j })),
)

/** Belotes, impasses et étoiles : une carte par joueur, comme sur PC. */
const details = computed(() =>
  players.value.map((j) => {
    const success = j.finesses ? rate(j.finessesWon, j.finesses) : null
    return {
      id: j.player,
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

const panaches = computed(() => {
  const withBelote = players.value.filter((j) => j.panache !== null)
  const max = Math.max(10, ...withBelote.map((j) => Math.abs(j.panache!)))
  return withBelote
    .sort((a, b) => b.panache! - a.panache!)
    .map((j) => {
      const share = (Math.abs(j.panache!) / max) * 50
      const positive = j.panache! > 0
      // Les couleurs de la maquette validée : plus audacieux que le groupe en orange,
      // plus prudent en vert — comme sur PC.
      return {
        name: name(j.player),
        color: positive ? BAD : GOOD,
        left: `${(positive ? 50 : 50 - share).toFixed(1)}%`,
        width: `${share.toFixed(1)}%`,
        value: signed(j.panache!),
      }
    })
})
</script>

<template>
  <div>
    <p v-if="session.archives.length === 0" class="mt-8 text-center text-[15px] text-sage">
      Aucune partie terminée pour l'instant. Les statistiques apparaîtront après la première.
    </p>

    <template v-else>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <BotFilter />
        <p class="ml-auto text-[13px] text-dusk">
          {{ total }} partie{{ total > 1 ? 's' : '' }} terminée{{ total > 1 ? 's' : '' }}
        </p>
      </div>
      <SubTabs v-model="view" :options="SUB_TABS" class="mt-3" />

      <p v-if="total === 0 && view !== 'games'" class="mt-8 text-center text-[15px] text-sage">
        Aucune partie terminée dans cette sélection : changez les interrupteurs ci-dessus.
      </p>
      <template v-else>
        <div>
          <section v-if="view === 'duos'">
            <StatsPodium :rows="duoRows" kind="duo" phone />
            <StatsTitle class="mt-6 mb-2 font-display text-xl" title="Duo par duo" help="duos" />
            <StatsLines :rows="duoRows" kind="duo" phone />
            <StatsTiers :archives="archives" kind="duo" phone />
          </section>

          <section v-if="view === 'players'">
            <StatsPodium :rows="playerRows" kind="player" phone />
            <StatsTitle class="mt-6 mb-2 font-display text-xl" title="Joueur par joueur" help="players" />
            <StatsLines :rows="playerRows" kind="player" phone />
            <StatsLevel :archives="archives" phone />
          </section>

          <section v-if="view === 'players'">
            <StatsTitle
              class="mt-6 mb-2 font-display text-xl"
              title="Belotes, impasses, étoiles et réflexion"
              help="details"
            />
            <div class="grid grid-cols-2 gap-2.5 max-[380px]:gap-2">
              <div
                v-for="d in details"
                :key="d.id"
                class="rounded-xl border border-white/8 bg-white/4 px-3 py-2.5 max-[380px]:px-2"
              >
                <p class="mb-1.5 text-[15px] font-semibold">{{ d.name }}</p>
                <div v-for="l in d.rows" :key="l.what" class="flex items-baseline gap-2 py-0.5">
                  <span class="grow text-[13px] text-sage">{{ l.what }}</span>
                  <span
                    class="text-[14px] font-semibold whitespace-nowrap tabular-nums"
                    :style="{ color: l.color }"
                    >{{ l.value }}</span
                  >
                </div>
              </div>
            </div>
          </section>

          <StatsTiers v-if="view === 'players'" :archives="archives" kind="player" phone />

          <section v-if="view === 'players'">
            <StatsTitle class="mt-6 mb-1 font-display text-xl" title="Le panache" help="panache" />
            <p class="mb-3 text-[13px] leading-relaxed text-sage">
              Écart moyen entre ce qu'un joueur annonce au-delà du minimum (80, ou 10 de plus que la dernière
              annonce adverse) et ce que <em>les autres</em> annoncent au-delà du minimum avec une main de
              force comparable. Capots et générales à part.
            </p>
            <div v-if="panaches.length" class="flex flex-col gap-2">
              <div v-for="p in panaches" :key="p.name" class="flex items-center gap-2.5">
                <span class="w-16 shrink-0 text-right text-[15px] font-semibold">{{ p.name }}</span>
                <div class="relative h-6 grow">
                  <div class="absolute top-0 bottom-0 left-1/2 w-px bg-white/20"></div>
                  <div
                    class="absolute top-0 h-6 rounded"
                    :style="{ left: p.left, width: p.width, background: p.color }"
                  ></div>
                </div>
                <span class="w-12 shrink-0 text-[15px] font-bold tabular-nums" :style="{ color: p.color }">
                  {{ p.value }}
                </span>
              </div>
              <div class="mt-1 ml-[74px] mr-14 flex justify-between text-[12px] text-dusk">
                <span>plus prudent</span><span>plus audacieux</span>
              </div>
            </div>
            <p v-else class="text-[15px] text-sage">
              Pas encore assez de prises pour comparer les tempéraments.
            </p>
          </section>

          <template v-if="view === 'bidding'">
            <StatsBidding :players="thePlayers" :colors="colors" :calls="calls" :roles="roles" />
            <StatsGaps :players="thePlayers" :colors="colors" :gaps="gaps" />
          </template>
          <StatsTimes v-if="view === 'times'" :players="thePlayers" :colors="colors" :times="times" />
          <StatsGames v-if="view === 'games'" :archives="archives" :unfinished="unfinished" />
        </div>
      </template>
    </template>
  </div>
</template>
