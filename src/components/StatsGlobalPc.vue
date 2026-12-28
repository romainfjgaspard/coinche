<script setup lang="ts">
import { onMounted } from 'vue'
import { globalBidding, globalCalls, globalGaps, globalTimes } from '../game/statsGlobal'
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
import StatsClimb from './StatsClimb.vue'
import StatsDetails from './StatsDetails.vue'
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

// --- Bidding and play: the same sections as on a phone, full width; the games on two columns.
const thePlayers = computed(() => playersOf(props.archives))
const playerColors = computed(() => colorsOf(thePlayers.value))
const calls = computed(() => globalCalls(props.archives))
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
      <StatsLevel :archives="archives" />
      <StatsDetails :players="players" />
      <StatsQuality :archives="archives" />
    </template>
    <div v-else-if="view === 'bidding'" class="mt-4">
      <StatsClimb :archives="archives" :rows="playerRows" kind="player" />
      <StatsBidding
        :players="thePlayers"
        :colors="playerColors"
        :calls="calls"
        :bidding="bidding.lines"
        :unlogged="bidding.unlogged"
        :align-trailing="3"
      />
      <StatsSituations
        :players="thePlayers"
        :colors="playerColors"
        :bidding="bidding.lines"
        :unlogged="bidding.unlogged"
        :panache="{ players, archives }"
      />
      <StatsGaps :players="thePlayers" :colors="playerColors" :gaps="gaps" />
      <StatsTimes :players="thePlayers" :colors="playerColors" :times="times" only="bids" />
    </div>
    <div v-else-if="view === 'playing'" class="mt-4">
      <StatsAllFinesses :players="players" :untallied-tens="untalliedTens(archives)" />
      <StatsTimes :players="thePlayers" :colors="playerColors" :times="times" only="cards" />
    </div>
    <div v-else class="mt-4 grid grid-cols-2 items-start gap-x-10">
      <StatsGames
        :archives="archives"
        :unfinished="unfinished"
        :came-from="cameFrom"
        @open="(code) => emit('open', code)"
      />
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
