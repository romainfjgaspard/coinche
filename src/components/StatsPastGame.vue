<script setup lang="ts">
/**
 * A finished game opened from the Parties sub-tab: its "Partie" view (Score, Enchères, Jeu,
 * Donnes), the same as for the game in progress, read back from its journal and seen from
 * the reader's team when they played it, from the first duo of the seating otherwise.
 *
 * The way back to all the games keeps a fixed place, at the start of the bar above the
 * sub-tabs. While the game is read, the bar, the sub-tabs and the scoreboard keep their
 * place, so that nothing jumps when the journal arrives; a refused or failed reading says so.
 */
import { computed } from 'vue'
import { endOf } from '../game/archive'
import type { PlayerId } from '../game/players'
import { nameOf } from '../stores/roster'
import { useSession } from '../stores/session'
import { useFinishedGame } from '../composables/useFinishedGame'
import { provideGameView } from '../composables/useGameView'
import SubTabs from './SubTabs.vue'
import StatsGamePhone from './StatsGamePhone.vue'
import StatsGamePc from './StatsGamePc.vue'

const props = defineProps<{ code: string; large?: boolean }>()
/** The sub-tab shown, held by the screen: it follows in the address. */
const view = defineModel<string>('view', { required: true })
const emit = defineEmits<{ back: [] }>()

const session = useSession()
const { status, view: game, retry } = useFinishedGame(() => props.code)
provideGameView(game)

const SUB_TABS = [
  { id: 'score', label: 'Score' },
  { id: 'bidding', label: 'Enchères' },
  { id: 'playing', label: 'Jeu' },
  { id: 'deals', label: 'Donnes' },
] as const

/** The archive, when the list is loaded: it names the game before its journal arrives. */
const archive = computed(() => session.archives.find((a) => a.code === props.code) ?? null)
const when = computed(() => {
  const at = archive.value ? endOf(archive.value) : 0
  if (!at) return ''
  const day = new Date(at).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
  const hour = new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${hour}`
})
const duo = (players: readonly PlayerId[]): string => players.map(nameOf).join(' & ')
/** The two duos: ours first once the game is read, in the order of the seating before. */
const teams = computed<{ us: string; them: string; known: boolean } | null>(() => {
  if (status.value === 'ready')
    return {
      us: duo(game.teamPlayers(game.us.value)),
      them: duo(game.teamPlayers(game.them.value)),
      known: true,
    }
  const s = archive.value?.seating
  return s ? { us: duo([s[0], s[2]]), them: duo([s[1], s[3]]), known: false } : null
})

const MESSAGES: Record<string, string> = {
  reading: 'Lecture de la partie…',
  refused: "Lecture refusée : cette partie ne s'ouvre pas depuis cet appareil.",
  unfinished: "Cette partie n'est pas finie : elle se suit à sa table.",
  failed: "La partie n'a pas pu être lue.",
}
const message = computed(() => MESSAGES[status.value] ?? '')
</script>

<template>
  <div>
    <div class="flex h-9 items-center gap-3" :class="large ? 'mt-5' : 'mt-3'">
      <button
        type="button"
        class="shrink-0 cursor-pointer rounded-lg border border-white/15 px-2.5 py-1.5 font-semibold text-mist transition hover:border-white/35 hover:bg-white/5"
        :class="large ? 'text-xs' : 'text-[13px]'"
        data-testid="retour-parties"
        @click="emit('back')"
      >
        ‹ Toutes les parties
      </button>
      <span class="ml-auto truncate text-sage" :class="large ? 'text-xs' : 'text-[13px]'">{{ when }}</span>
    </div>
    <!-- The two duos, on a line of its own: its height does not depend on what is known yet -->
    <p class="mt-1 h-5 truncate font-semibold" :class="large ? 'text-[13px]' : 'text-[14px]'">
      <template v-if="teams">
        <span :class="teams.known ? 'text-gold' : 'text-mist'">{{ teams.us }}</span>
        <span class="font-normal text-dusk"> contre </span>
        <span :class="teams.known ? 'text-them' : 'text-mist'">{{ teams.them }}</span>
      </template>
    </p>

    <template v-if="large">
      <SubTabs v-model="view" :options="SUB_TABS" class="mt-3 max-w-xl" />
      <StatsGamePc v-if="status === 'ready'" :view="view" />
      <div v-else class="mt-[26px] min-h-[70vh]">
        <p class="text-sm text-sage" role="status">{{ message }}</p>
        <button
          v-if="status === 'failed'"
          type="button"
          class="mt-3 cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-mist transition hover:border-white/35"
          @click="retry"
        >
          Réessayer
        </button>
      </div>
    </template>
    <StatsGamePhone v-else v-model:view="view" :pending="status !== 'ready'">
      <template #pending>
        <p class="mt-6 text-[15px] text-sage" role="status">{{ message }}</p>
        <button
          v-if="status === 'failed'"
          type="button"
          class="mt-3 cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-[13px] font-semibold text-mist transition hover:border-white/35"
          @click="retry"
        >
          Réessayer
        </button>
      </template>
    </StatsGamePhone>
  </div>
</template>
