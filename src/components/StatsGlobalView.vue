<script setup lang="ts">
/**
 * Statistiques sur toutes les parties, lues depuis les archives.
 * Les duos, les joueurs, la réussite par palier et le panache.
 */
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
  globalBidding,
  globalTimes,
  untalliedTens,
} from '../game/statsGlobal'
import { useSession } from '../stores/session'
import { useArchiveFilter } from '../composables/useArchiveFilter'
import { colorsOf } from '../composables/playerColors'
import BotFilter from './BotFilter.vue'
import BulkAnalysisChip from './BulkAnalysisChip.vue'
import StatsTitle from './StatsTitle.vue'
import SubTabs from './SubTabs.vue'
import StatsBidding from './StatsBidding.vue'
import StatsGaps from './StatsGaps.vue'
import StatsTimes from './StatsTimes.vue'
import StatsGames from './StatsGames.vue'
import StatsLevel from './StatsLevel.vue'
import StatsLines from './StatsLines.vue'
import StatsPodium from './StatsPodium.vue'
import StatsClimb from './StatsClimb.vue'
import StatsDetails from './StatsDetails.vue'
import StatsQuality from './StatsQuality.vue'
import StatsSituations from './StatsSituations.vue'
import StatsAllFinesses from './StatsAllFinesses.vue'

const session = useSession()
// Rechargé à chaque ouverture : une partie finie depuis la dernière visite doit apparaître.
onMounted(() => {
  void session.loadArchives()
  void loadUnfinished()
})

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
  { id: 'playing', label: 'Jeu' },
  { id: 'games', label: 'Parties' },
] as const
/** La page ouverte, tenue par l'écran des stats : elle suit dans l'adresse. */
const view = defineModel<string>('view', { default: 'duos' })
/** The game whose view was just left, and the opening of a game from the Parties sub-tab. */
defineProps<{ cameFrom?: string | null }>()
const emit = defineEmits<{ open: [code: string] }>()

const thePlayers = computed(() => playersOf(archives.value))
const colors = computed(() => colorsOf(thePlayers.value))
const calls = computed(() => globalCalls(archives.value))
const bidding = computed(() => globalBidding(archives.value))
const gaps = computed(() => globalGaps(archives.value))
const times = computed(() => globalTimes(archives.value))

const duos = computed(() => duoStats(archives.value))
const players = computed(() => playerStats(archives.value))
const total = computed(() => archives.value.length)

const name = (p: PlayerId): string => nameOf(p)
const pairName = (p: readonly PlayerId[]): string => p.map(name).join(' & ')

/** Les lignes des tableaux et du classement : les mêmes colonnes pour un duo et un joueur. */
const duoRows = computed(() =>
  duos.value.map((d) => ({ key: pairKey(d.pair), name: pairName(d.pair), line: d })),
)
const playerRows = computed(() =>
  players.value.map((j) => ({ key: j.player, name: name(j.player), line: j })),
)
</script>

<template>
  <div>
    <p v-if="session.archives.length === 0" class="mt-8 text-center text-[15px] text-sage">
      Aucune partie terminée pour l'instant. Les statistiques apparaîtront après la première.
    </p>

    <template v-else>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <BotFilter />
        <BulkAnalysisChip />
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
            <StatsClimb :archives="archives" :rows="duoRows" kind="duo" phone />
          </section>

          <section v-if="view === 'players'">
            <StatsPodium :rows="playerRows" kind="player" phone />
            <StatsTitle class="mt-6 mb-2 font-display text-xl" title="Joueur par joueur" help="players" />
            <StatsLines :rows="playerRows" kind="player" phone />
            <StatsLevel :archives="archives" phone />
            <StatsDetails :players="players" phone />
            <StatsQuality :archives="archives" phone />
          </section>

          <template v-if="view === 'bidding'">
            <StatsClimb :archives="archives" :rows="playerRows" kind="player" phone />
            <StatsBidding
              :players="thePlayers"
              :colors="colors"
              :calls="calls"
              :bidding="bidding.lines"
              :unlogged="bidding.unlogged"
            />
            <StatsSituations
              :players="thePlayers"
              :colors="colors"
              :bidding="bidding.lines"
              :unlogged="bidding.unlogged"
              :panache="{ players, archives }"
              phone
            />
            <StatsGaps :players="thePlayers" :colors="colors" :gaps="gaps" />
            <StatsTimes :players="thePlayers" :colors="colors" :times="times" only="bids" />
          </template>
          <template v-if="view === 'playing'">
            <StatsAllFinesses :players="players" :untallied-tens="untalliedTens(archives)" phone />
            <StatsTimes :players="thePlayers" :colors="colors" :times="times" only="cards" />
          </template>
          <StatsGames
            v-if="view === 'games'"
            :archives="archives"
            :unfinished="unfinished"
            :came-from="cameFrom"
            @open="(code) => emit('open', code)"
          />
        </div>
      </template>
    </template>
  </div>
</template>
