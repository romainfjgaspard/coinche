/**
 * Les parties retenues par les statistiques globales, selon des interrupteurs
 * indépendants : les parties avec bot, les parties sans bot (par défaut, sans bot
 * seulement) ; l'objectif de la partie (500, 1000…, 1000 seul par défaut) ; normale ou
 * blitz (normale seule par défaut). Par défaut, on compare donc des parties comparables.
 *
 * L'état est partagé (niveau module) : téléphone et PC, onglet et sous-onglets
 * voient le même choix. Les bots d'un même niveau y sont regroupés.
 */
import { computed, ref } from 'vue'
import type { Archive } from '../game/archive'
import { groupBots } from '../game/statsGlobal'
import { PLAYER_IDS, type PlayerId, onlyHumansAmong } from '../game/players'
import { type UnfinishedGame, readUnfinishedGames } from '../firebase/game'
import { useSession } from '../stores/session'

const withBots = ref(false)
const withoutBots = ref(true)
const rawUnfinished = ref<UnfinishedGame[] | null>(null)
/** Les objectifs retenus : la partie classique en 1000 par défaut. */
const shownTargets = ref<number[]>([1000])
const withNormal = ref(true)
const withBlitz = ref(false)
/**
 * Whose games count: the core team by default (the four original players, so a game with
 * anyone else at the table is left out), or every player.
 */
export type PlayerScope = 'core' | 'all'
const playerScope = ref<PlayerScope>('core')

interface Filtered {
  seating?: readonly PlayerId[] | null
  players?: readonly PlayerId[] | Record<PlayerId, unknown>
  bots?: string[]
  target?: number
  blitz?: boolean
}
const hasBot = (a: Filtered): boolean => (a.bots ?? []).length > 0
const targetOf = (a: Filtered): number => a.target ?? 1000
/** The seats of a game: its seating, or for an unfinished game without one, its players. */
const seatsOf = (a: Filtered): readonly PlayerId[] =>
  a.seating ?? (Array.isArray(a.players) ? a.players : Object.keys(a.players ?? {}))
export const isCore = (a: Filtered): boolean => onlyHumansAmong(seatsOf(a), PLAYER_IDS)

export function useArchiveFilter() {
  const session = useSession()
  const inScope = (a: Filtered): boolean => playerScope.value === 'all' || isCore(a)
  /** The games of the chosen players: the other chips count among them. */
  const scoped = computed(() => session.archives.filter(inScope))
  const kept = (a: Filtered): boolean =>
    inScope(a) &&
    (hasBot(a) ? withBots.value : withoutBots.value) &&
    // Un seul objectif joué : pas de puce pour le choisir, donc pas de filtre.
    (targets.value.length <= 1 || shownTargets.value.includes(targetOf(a))) &&
    (a.blitz ? withBlitz.value : withNormal.value)
  /** Les objectifs joués, et combien de parties pour chacun : une puce par objectif. */
  const targets = computed(() => {
    const counts = new Map<number, number>()
    for (const a of scoped.value) counts.set(targetOf(a), (counts.get(targetOf(a)) ?? 0) + 1)
    return [...counts].sort(([a], [b]) => a - b).map(([target, count]) => ({ target, count }))
  })
  const countBlitz = computed(() => scoped.value.filter((a) => a.blitz).length)
  const countNormal = computed(() => scoped.value.length - countBlitz.value)
  function toggleTarget(target: number): void {
    shownTargets.value = shownTargets.value.includes(target)
      ? shownTargets.value.filter((t) => t !== target)
      : [...shownTargets.value, target]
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
