<script setup lang="ts">
/**
 * The statistics: those of the game in progress, computed from its journal and so live (an
 * event arrives, the figures move), and those of all the games, from which a finished game
 * opens in the same "Partie" view.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { readStatsAddress, writeStatsAddress } from '../composables/statsAddress'
import { nameOf } from '../stores/roster'
import StatsGlobalView from './StatsGlobalView.vue'
import StatsGamePc from './StatsGamePc.vue'
import StatsGamePhone from './StatsGamePhone.vue'
import StatsGlobalPc from './StatsGlobalPc.vue'
import StatsPastGame from './StatsPastGame.vue'
import { globalSummary } from '../game/statsGlobal'
import { useArchiveFilter } from '../composables/useArchiveFilter'
import { provideGameView, sessionGameView } from '../composables/useGameView'
import ArchiveFilter from './ArchiveFilter.vue'
import BulkAnalysisChip from './BulkAnalysisChip.vue'
import SubTabs from './SubTabs.vue'
import { useSession } from '../stores/session'
import { useLargeScreen } from '../composables/useLargeScreen'
import { useTableLayout } from '../composables/useTableLayout'

const session = useSession()
const large = useLargeScreen()
const L = useTableLayout()
/** Opened from the home screen: no game in progress, only the history. */
const props = defineProps<{
  globalOnly?: boolean
  /** The word of the way back: « Accueil » from the home screen, « Salon » from the lobby */
  backLabel?: string
}>()
const emit = defineEmits<{ close: [] }>()
/** The page the address asks for (a shared link), otherwise the first one. */
const asked = readStatsAddress()
const tab = ref<'game' | 'global'>(props.globalOnly ? 'global' : (asked?.tab ?? 'game'))

/** The game in progress, shown by the "Partie en cours" tab and the deals reviewed from it. */
const game = sessionGameView()
provideGameView(game)

/*
 * On PC the archives are read here: the header sums up all the games and holds their
 * settings. Read again at each opening.
 */
onMounted(() => {
  if (large.value) void session.loadArchives()
})
const { archives } = useArchiveFilter()

/** The sub-tabs of the game in progress: one page per theme. */
const SUB_TABS_GAME = [
  { id: 'score', label: 'Score' },
  { id: 'bidding', label: 'Enchères' },
  { id: 'playing', label: 'Jeu' },
  { id: 'deals', label: 'Donnes' },
] as const
const gameView = ref<string>(asked?.tab === 'game' ? asked.view : 'score')
const SUB_TABS_GLOBAL = [
  { id: 'duos', label: 'Duos' },
  { id: 'players', label: 'Joueurs' },
  { id: 'bidding', label: 'Enchères' },
  { id: 'playing', label: 'Jeu' },
  { id: 'games', label: 'Parties' },
] as const
const globalView = ref<string>(asked?.tab === 'global' ? asked.view : 'duos')

/**
 * A finished game opened from the Parties sub-tab, and the sub-tab shown in it. All the
 * games stay mounted underneath, hidden: back from the game, the unfolded evening and the
 * position in the list are where they were left.
 */
const pastGame = ref<string | null>(asked?.game?.code ?? null)
const pastView = ref<string>(asked?.game?.view ?? 'score')
/** The game whose view was just left: its evening is unfolded again, even after a cold link. */
const cameFrom = ref<string | null>(null)
const scroller = ref<HTMLElement | null>(null)
/** Where the list of all the games was scrolled to when a game was opened from it. */
let listScroll: number | null = null

function openPast(code: string): void {
  listScroll = scroller.value?.scrollTop ?? null
  pastGame.value = code
  pastView.value = 'score'
  if (scroller.value) scroller.value.scrollTop = 0
}
async function closePast(): Promise<void> {
  cameFrom.value = pastGame.value
  pastGame.value = null
  globalView.value = 'games'
  await nextTick()
  const box = scroller.value
  if (!box) return
  if (listScroll !== null) box.scrollTop = listScroll
  else box.querySelector(`[data-game="${cameFrom.value}"]`)?.scrollIntoView({ block: 'center' })
  listScroll = null
}
/**
 * While a game is open, "Toutes les parties" is the way back to the list, the only one: it
 * says so with a « ‹ », at the place of its tab.
 */
const isWayBack = (id: 'game' | 'global'): boolean =>
  id === 'global' && tab.value === 'global' && pastGame.value !== null
function chooseTab(id: 'game' | 'global'): void {
  if (isWayBack(id)) void closePast()
  tab.value = id
}

// The open page follows in the address, so that its link can be copied; it leaves with the stats.
watch(
  [tab, gameView, globalView, pastGame, pastView],
  () =>
    writeStatsAddress(
      tab.value === 'game'
        ? { tab: 'game', view: gameView.value }
        : pastGame.value
          ? { tab: 'global', view: 'games', game: { code: pastGame.value, view: pastView.value } }
          : { tab: 'global', view: globalView.value },
    ),
  { immediate: true },
)
onBeforeUnmount(() => writeStatsAddress(null))

const teamName = (team: 0 | 1): string => game.teamPlayers(team).map(nameOf).join(' & ')
/** The line to the right of the tabs, as on the mockup. */
const header = computed(() => {
  if (tab.value === 'game') {
    const n = game.dealsPlayed.value
    return `${teamName(game.us.value)} contre ${teamName(game.them.value)} · ${n} donne${n > 1 ? 's' : ''} · objectif ${game.target.value}${game.blitz.value ? ' · blitz' : ''}`
  }
  const r = globalSummary(archives.value)
  const pl = (v: number, word: string) => `${v} ${word}${v > 1 ? 's' : ''}`
  const since =
    r.since === null
      ? ''
      : ` · depuis le ${new Date(r.since).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`
  return `${pl(r.games, 'partie')} · ${pl(r.deals, 'donne')} · ${pl(r.takes, 'prise')}${since}`
})
const TABS = computed(() =>
  (
    [
      // Three buttons share the line of a phone: the short name leaves room for the third one.
      { id: 'game', label: large.value ? 'Partie en cours' : 'En cours' },
      { id: 'global', label: 'Toutes les parties' },
    ] as const
  ).filter((t) => !props.globalOnly || t.id === 'global'),
)
const backLabel = computed(() => props.backLabel ?? (props.globalOnly ? 'Accueil' : 'Table'))
</script>

<template>
  <!-- On PC: the validated mockups, drawn for 1920 px and scaled to the screen -->
  <div v-if="large" ref="scroller" class="h-full w-full overflow-y-auto bg-felt-dark text-ivory">
    <div class="px-11 pt-[22px] pb-10" :style="{ zoom: L.t }">
      <div class="flex items-center gap-2">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="cursor-pointer rounded-full border px-3.5 py-[7px] text-[13px] transition"
          :class="
            tab === t.id
              ? 'border-gold bg-gold/20 font-semibold text-gold'
              : 'border-white/14 font-medium text-sage hover:border-white/35 hover:text-mist'
          "
          :data-testid="isWayBack(t.id) ? 'retour-parties' : undefined"
          @click="chooseTab(t.id)"
        >
          {{ isWayBack(t.id) ? `‹ ${t.label}` : t.label }}
        </button>
        <ArchiveFilter v-if="tab === 'global' && !pastGame" class="ml-3" />
        <BulkAnalysisChip class="ml-3" />
        <span class="ml-auto text-xs text-dusk">{{ header }}</span>
        <button
          type="button"
          class="ml-4 cursor-pointer rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-mist transition hover:border-white/35 hover:bg-white/5"
          @click="emit('close')"
        >
          {{ backLabel }}
        </button>
      </div>
      <template v-if="tab === 'game'">
        <SubTabs v-model="gameView" :options="SUB_TABS_GAME" class="mt-5 max-w-xl" />
        <StatsGamePc :view="gameView" />
      </template>
      <template v-else>
        <StatsPastGame v-if="pastGame" v-model:view="pastView" :code="pastGame" large />
        <div v-show="!pastGame">
          <SubTabs v-model="globalView" :options="SUB_TABS_GLOBAL" class="mt-5 max-w-2xl" />
          <p v-if="!archives.length && globalView !== 'games'" class="mt-10 text-sm text-sage">
            Aucune partie terminée dans cette sélection : changez les réglages ci-dessus.
          </p>
          <StatsGlobalPc
            v-else
            :archives="archives"
            :view="globalView"
            :came-from="cameFrom"
            @open="openPast"
          />
        </div>
      </template>
    </div>
  </div>

  <div v-else ref="scroller" class="mx-auto h-full w-full max-w-md overflow-y-auto bg-felt-dark text-ivory">
    <!-- On PC the content follows the scale of the screen, so that text stays readable at 2560 px -->
    <div
      class="mx-auto px-5 pt-4 pb-8 max-[380px]:px-4 lg:max-w-[1180px] lg:px-10 lg:pt-8"
      :style="large ? { zoom: L.t * 1.2 } : undefined"
    >
      <div class="flex items-center gap-1.5">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="cursor-pointer rounded-full border px-3 py-1.5 text-[14px] whitespace-nowrap transition max-[380px]:px-2.5"
          :class="
            tab === t.id
              ? 'border-gold bg-gold/20 font-semibold text-gold'
              : 'border-white/15 text-sage hover:border-white/35 hover:text-mist'
          "
          :data-testid="isWayBack(t.id) ? 'retour-parties' : undefined"
          @click="chooseTab(t.id)"
        >
          {{ isWayBack(t.id) ? `‹ ${t.label}` : t.label }}
        </button>
        <button
          type="button"
          class="ml-auto shrink-0 cursor-pointer rounded-lg border border-white/15 px-2.5 py-1.5 text-[13px] font-semibold text-mist transition hover:border-white/35 hover:bg-white/5"
          @click="emit('close')"
        >
          {{ backLabel }}
        </button>
      </div>

      <template v-if="tab === 'global'">
        <StatsPastGame v-if="pastGame" v-model:view="pastView" :code="pastGame" />
        <StatsGlobalView
          v-show="!pastGame"
          v-model:view="globalView"
          :came-from="cameFrom"
          @open="openPast"
        />
      </template>

      <StatsGamePhone v-else v-model:view="gameView" />
    </div>
  </div>
</template>
