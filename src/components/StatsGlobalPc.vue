<script setup lang="ts">
import { onMounted } from 'vue'
import { globalBidding, globalGaps, globalTimes } from '../game/statsGlobal'
import { summaries } from '../composables/useAnalysisSummaries'
import { colorsOf } from '../composables/playerColors'
import { useArchiveFilter } from '../composables/useArchiveFilter'
import StatsTitle from './StatsTitle.vue'
import StatsGaps from './StatsGaps.vue'
import StatsTimes from './StatsTimes.vue'
import StatsGames from './StatsGames.vue'
import StatsLevel from './StatsLevel.vue'
import StatsLines from './StatsLines.vue'
import StatsPodium from './StatsPodium.vue'
import StatsClimb from './StatsClimb.vue'
import StatsQuality from './StatsQuality.vue'
import StatsSituations from './StatsSituations.vue'
import StatsAllFinesses from './StatsAllFinesses.vue'
/**
 * Statistiques de toutes les parties, sur grand écran — la maquette validée
 * « Stats — toutes les parties — ordinateur ». Dessinée pour 1920 px ; le parent la
 * met à l'échelle de l'écran.
 */
import { computed } from 'vue'
import type { PlayerId } from '../game/players'
import { nameOf } from '../stores/roster'
import { pairKey, duoStats, playersOf, playerStats, untalliedTens } from '../game/statsGlobal'
import type { Archive } from '../game/archive'

const props = defineProps<{ archives: Archive[]; view: string; cameFrom?: string | null }>()
/** A game opened from the Parties sub-tab. */
const emit = defineEmits<{ open: [code: string] }>()

// --- Bidding, play and games: the same sections as on a phone, full width.
const thePlayers = computed(() => playersOf(props.archives))
const playerColors = computed(() => colorsOf(thePlayers.value))
const bidding = computed(() => globalBidding(props.archives))
const gaps = computed(() => globalGaps(props.archives))
const times = computed(() => globalTimes(props.archives))
const { unfinished, loadUnfinished } = useArchiveFilter()
onMounted(() => {
  void loadUnfinished()
})

const name = (p: PlayerId): string => nameOf(p)
const pairName = (p: readonly PlayerId[]): string => p.map(name).join(' & ')

const duos = computed(() => duoStats(props.archives))
const players = computed(() => playerStats(props.archives))

// --- Duos et joueurs : le classement et le tableau, les mêmes colonnes pour les deux
const duoRows = computed(() =>
  duos.value.map((d) => ({ key: pairKey(d.pair), name: pairName(d.pair), line: d })),
)
const playerRows = computed(() =>
  players.value.map((j) => ({ key: j.player, name: name(j.player), line: j })),
)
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
      <StatsClimb :archives="archives" :rows="duoRows" kind="duo" />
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
      <StatsQuality :archives="archives" />
      <!-- Out of sight until the block above has its figures: they would push these down -->
      <div :class="{ invisible: !summaries }">
        <StatsLevel :archives="archives" />
        <StatsClimb :archives="archives" :rows="playerRows" kind="player" />
      </div>
    </template>
    <div v-else-if="view === 'bidding'" class="mt-4">
      <StatsSituations
        :players="thePlayers"
        :colors="playerColors"
        :bidding="bidding.lines"
        :unlogged="bidding.unlogged"
        :panache="{ players, archives }"
      />
      <StatsGaps :players="thePlayers" :colors="playerColors" :gaps="gaps" />
    </div>
    <div v-else-if="view === 'playing'" class="mt-4">
      <StatsAllFinesses :players="players" :untallied-tens="untalliedTens(archives)" />
      <StatsTimes :players="thePlayers" :colors="playerColors" :times="times" />
    </div>
    <StatsGames
      v-else
      class="mt-4"
      :archives="archives"
      :unfinished="unfinished"
      :came-from="cameFrom"
      @open="(code) => emit('open', code)"
    />

    <!-- One per tab: shared by both, it would slide from its place in one to its place in the other -->
    <p
      v-if="view === 'duos' || view === 'players'"
      :key="view"
      class="mt-6 text-xs leading-relaxed text-dusk"
    >
      <b class="text-mist">Lecture.</b>
      L'or et le bleu désignent les équipes, jamais la qualité d'un résultat ; le vert et le rouge sont
      réservés aux valeurs, et le signe est toujours écrit. Les pourcentages portent un fond dégradé, d'autant
      plus soutenu que le taux est élevé. « Pire score » remplace le maximum, qui tourne toujours autour de
      1000 puisque la partie s'y arrête. « Bilan » est le net par donne : points marqués en prenant, moins
      points offerts en chutant.
    </p>
  </div>
</template>
