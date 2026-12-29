/**
 * Which games the global statistics keep, from three settings: who plays (the core team,
 * guests, bots), the target of the game (500, 1000…), its mode (normal or blitz). Every game
 * has exactly one value in each setting, and every value is a button turned on or off. By
 * default, comparable games: the core team, the classic 1000, normal.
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
 * Who sat at the table: the four original players alone, at least one guest, or at least one
 * bot, whoever the humans are.
 */
export type PlayerGroup = 'core' | 'guests' | 'bots'
export type GameMode = 'normal' | 'blitz'

/** The seats of a game: its seating, or for an unfinished game without one, its players. */
const seatsOf = (a: Filtered): readonly PlayerId[] =>
  a.seating ?? (Array.isArray(a.players) ? a.players : Object.keys(a.players ?? {}))

/** Whether every human at the table is of the core team, bots aside. */
export const isCore = (a: Filtered): boolean => onlyHumansAmong(seatsOf(a), PLAYER_IDS)

export const groupOf = (a: Filtered): PlayerGroup => (a.bots?.length ? 'bots' : isCore(a) ? 'core' : 'guests')
const targetOf = (a: Filtered): number => a.target ?? RULES.target
const modeOf = (a: Filtered): GameMode => (a.blitz ? 'blitz' : 'normal')

/** A value of a setting, and how many games have it. */
export interface Offer<T> {
  value: T
  count: number
}
export interface Offered {
  groups: Offer<PlayerGroup>[]
  targets: Offer<number>[]
  modes: Offer<GameMode>[]
}

const counted = <T>(values: T[], order: T[]): Offer<T>[] =>
  order
    .map((value) => ({ value, count: values.filter((v) => v === value).length }))
    .filter((o) => o.count > 0)

/**
 * The buttons of each setting: the values played, over all the games whatever is turned on,
 * so that a click moves no button.
 */
export function offeredBy(games: Filtered[]): Offered {
  const targets = games.map(targetOf)
  return {
    groups: counted(games.map(groupOf), ['core', 'guests', 'bots']),
    targets: counted(
      targets,
      [...new Set(targets)].sort((a, b) => a - b),
    ),
    modes: counted(games.map(modeOf), ['normal', 'blitz']),
  }
}

/** The values turned on by hand in each setting; null as long as none of its buttons was touched. */
export interface FilterChoice {
  groups: PlayerGroup[] | null
  targets: number[] | null
  modes: GameMode[] | null
}
/** The values kept in each setting; null when it filters nothing, for lack of a second value. */
export type Selection = FilterChoice

/** The classic value alone, or every value played when it was not: it would show nothing. */
const byDefault = <T>(played: Offer<T>[], classic: T): T[] =>
  played.some((o) => o.value === classic) ? [classic] : played.map((o) => o.value)

/**
 * What the choice keeps. A setting nobody touched takes its default: the core team, then
 * 1000 and normal among the games of the chosen players.
 */
export function selectionOf(games: Filtered[], choice: FilterChoice): Selection {
  const offered = offeredBy(games)
  const groups = offered.groups.length > 1 ? (choice.groups ?? byDefault(offered.groups, 'core')) : null
  const played = offeredBy(games.filter((a) => groups === null || groups.includes(groupOf(a))))
  return {
    groups,
    targets: offered.targets.length > 1 ? (choice.targets ?? byDefault(played.targets, RULES.target)) : null,
    modes: offered.modes.length > 1 ? (choice.modes ?? byDefault(played.modes, 'normal')) : null,
  }
}

const within = <T>(kept: T[] | null, value: T): boolean => kept === null || kept.includes(value)

export const keeps = (a: Filtered, s: Selection): boolean =>
  within(s.groups, groupOf(a)) && within(s.targets, targetOf(a)) && within(s.modes, modeOf(a))

/** The values kept once a button is clicked. */
export const toggled = <T>(kept: T[], value: T): T[] =>
  kept.includes(value) ? kept.filter((v) => v !== value) : [...kept, value]
