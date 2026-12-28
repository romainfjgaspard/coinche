/**
 * The games the global statistics keep, from independent switches: the games with a bot,
 * the games without (by default, without bot only); the target of the game (500, 1000…,
 * the classic 1000 alone by default, every target played when the selection has no game
 * in 1000); normal or blitz (normal alone by default). By default, comparable games.
 *
 * The state is shared (module level): phone and PC, tab and sub-tabs see the same choice.
 * The rules of the filter are pure (`game/archiveFilter.ts`); the bots of one level are
 * grouped in the archives handed out.
 */
import { computed, ref } from 'vue'
import type { Archive } from '../game/archive'
import {
  type FilterChoice,
  type Filtered,
  type PlayerScope,
  hasBot,
  inScope,
  isCore,
  keeps,
  shownTargetsOf,
  targetCounts,
} from '../game/archiveFilter'
import { groupBots } from '../game/statsGlobal'
import { type UnfinishedGame, readUnfinishedGames } from '../firebase/game'
import { useSession } from '../stores/session'

const withBots = ref(false)
const withoutBots = ref(true)
const rawUnfinished = ref<UnfinishedGame[] | null>(null)
/** The targets ticked by hand: null as long as no chip was touched, the default then applies. */
const chosenTargets = ref<number[] | null>(null)
const withNormal = ref(true)
const withBlitz = ref(false)
const playerScope = ref<PlayerScope>('core')

export function useArchiveFilter() {
  const session = useSession()
  /** The games of the chosen players: the other chips count among them. */
  const scoped = computed(() => session.archives.filter((a) => inScope(a, playerScope.value)))
  /** The targets played, and how many games for each: one chip per target. */
  const targets = computed(() => targetCounts(scoped.value))
  const played = computed(() => targets.value.map((t) => t.target))
  const shownTargets = computed(() => shownTargetsOf(played.value, chosenTargets.value))
  const choice = computed<FilterChoice>(() => ({
    scope: playerScope.value,
    withBots: withBots.value,
    withoutBots: withoutBots.value,
    targets: chosenTargets.value,
    withNormal: withNormal.value,
    withBlitz: withBlitz.value,
  }))
  const kept = (a: Filtered): boolean => keeps(a, choice.value, played.value)
  const countBlitz = computed(() => scoped.value.filter((a) => a.blitz).length)
  const countNormal = computed(() => scoped.value.length - countBlitz.value)
  function toggleTarget(target: number): void {
    const shown = shownTargets.value
    chosenTargets.value = shown.includes(target) ? shown.filter((t) => t !== target) : [...shown, target]
  }
  const archives = computed<Archive[]>(() => groupBots(session.archives.filter(kept)))
  const countCore = computed(() => session.archives.filter(isCore).length)
  const countWithBots = computed(() => scoped.value.filter(hasBot).length)
  const countWithoutBots = computed(() => scoped.value.length - countWithBots.value)
  const unfinished = computed(() => rawUnfinished.value?.filter(kept) ?? null)

  async function loadUnfinished(): Promise<void> {
    try {
      rawUnfinished.value = await readUnfinishedGames()
    } catch {
      rawUnfinished.value = []
    }
  }

  return {
    withBots,
    withoutBots,
    archives,
    countWithBots,
    countWithoutBots,
    unfinished,
    loadUnfinished,
    targets,
    shownTargets,
    toggleTarget,
    withNormal,
    withBlitz,
    countNormal,
    countBlitz,
    playerScope,
    countCore,
  }
}
