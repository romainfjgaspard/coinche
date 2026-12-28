/**
 * Which games the global statistics keep, from independent switches: the games with a bot
 * and those without; the target of the game (500, 1000…); normal or blitz; the core team
 * or every player. By default, comparable games: without bot, the classic 1000, normal.
 *
 * Pure: the choice is held by `useArchiveFilter`, which applies these functions to the
 * archives and to the unfinished games.
 */
import { PLAYER_IDS, type PlayerId, onlyHumansAmong } from './players'
import { RULES } from './rules'

/** What the filter reads of a game: an archive, or an unfinished game. */
export interface Filtered {
  seating?: readonly PlayerId[] | null
  players?: readonly PlayerId[] | Record<PlayerId, unknown>
  bots?: string[]
  target?: number
  blitz?: boolean
}

/**
 * Whose games count: the core team (the four original players, so a game with anyone else
 * at the table is left out), or every player.
 */
export type PlayerScope = 'core' | 'all'

export interface FilterChoice {
  scope: PlayerScope
  withBots: boolean
  withoutBots: boolean
  /** The targets ticked by hand; null as long as no target chip was touched. */
  targets: number[] | null
  withNormal: boolean
  withBlitz: boolean
}

export const hasBot = (a: Filtered): boolean => (a.bots ?? []).length > 0
export const targetOf = (a: Filtered): number => a.target ?? RULES.target

/** The seats of a game: its seating, or for an unfinished game without one, its players. */
const seatsOf = (a: Filtered): readonly PlayerId[] =>
  a.seating ?? (Array.isArray(a.players) ? a.players : Object.keys(a.players ?? {}))

export const isCore = (a: Filtered): boolean => onlyHumansAmong(seatsOf(a), PLAYER_IDS)
export const inScope = (a: Filtered, scope: PlayerScope): boolean => scope === 'all' || isCore(a)

/** How many games were played for each target, in ascending order: one chip per target. */
export function targetCounts(games: Filtered[]): { target: number; count: number }[] {
  const counts = new Map<number, number>()
  for (const a of games) counts.set(targetOf(a), (counts.get(targetOf(a)) ?? 0) + 1)
  return [...counts].sort(([a], [b]) => a - b).map(([target, count]) => ({ target, count }))
}

/** The targets played, in ascending order. */
export const playedTargets = (games: Filtered[]): number[] => targetCounts(games).map((t) => t.target)

/**
 * The targets shown: those ticked by hand, and before any chip is touched the classic
 * target alone. When no game of the selection was played for the classic target, that
 * default would show nothing: every target played is then shown.
 */
export const shownTargetsOf = (played: number[], chosen: number[] | null): number[] =>
  chosen ?? (played.includes(RULES.target) ? [RULES.target] : played)

/**
 * Whether the choice keeps a game. `played` lists the targets played by the chosen players
 * (`playedTargets` of the games in scope): with a single one there is no chip to choose
 * it, so the target does not filter.
 */
export const keeps = (a: Filtered, choice: FilterChoice, played: number[]): boolean =>
  inScope(a, choice.scope) &&
  (hasBot(a) ? choice.withBots : choice.withoutBots) &&
  (played.length <= 1 || shownTargetsOf(played, choice.targets).includes(targetOf(a))) &&
  (a.blitz ? choice.withBlitz : choice.withNormal)
