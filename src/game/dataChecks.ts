/**
 * What the database says of itself: archives written long after their game, archives written
 * before a field existed and not rebuilt since, games that never got their end or their
 * archive, and how much the card-by-card analysis has done and has left to do.
 *
 * Pure: no Vue, no Firestore.
 */
import type { Archive } from './archive'
import { isCore } from './archiveFilter'
import type { GameEvent } from './events'
import type { Seating } from './players'
import { journalScores } from './replay'
import { analyzableDeals } from './review'
import { RULES, isGameOver } from './rules'

/** The phone that ends a game writes its archive within seconds: beyond this, another one did. */
export const LATE_MS = 60_000

/**
 * The archives written more than a minute after the end of their game, the latest first, and
 * those that cannot tell, for lack of the time their game ended.
 */
export function lateArchives(archives: Archive[]): {
  late: { code: string; endedAt: number; delay: number }[]
  unknown: string[]
} {
  const late = archives
    .flatMap(({ code, endedAt, finishedAt }) =>
      endedAt === undefined ? [] : [{ code, endedAt, delay: finishedAt - endedAt }],
    )
    .filter((a) => a.delay > LATE_MS)
    .sort((a, b) => b.delay - a.delay)
  return { late, unknown: archives.filter((a) => a.endedAt === undefined).map((a) => a.code) }
}

/** The codes of the archives that lack each field the statistics read. */
export interface MissingFields {
  coinchesWon: string[]
  desperateCoinches: string[]
  surcoinches: string[]
  dealLog: string[]
  tricks: string[]
  /**
   * Neither `surcoinches` nor `dealLog`: their coinches still add the surcoinches up, and
   * nothing in the archive can tell one from the other.
   */
  mixedCoinches: string[]
}

export function missingFields(archives: Archive[]): MissingFields {
  const codes = (lacks: (a: Archive) => boolean) => archives.filter(lacks).map((a) => a.code)
  const lacksOne = (field: 'coinchesWon' | 'desperateCoinches' | 'surcoinches' | 'tricks') => (a: Archive) =>
    Object.values(a.players).some((p) => p[field] === undefined)
  return {
    coinchesWon: codes(lacksOne('coinchesWon')),
    desperateCoinches: codes(lacksOne('desperateCoinches')),
    surcoinches: codes(lacksOne('surcoinches')),
    dealLog: codes((a) => !a.dealLog),
    tricks: codes((a) => a.tricksPlayed === undefined || lacksOne('tricks')(a)),
    mixedCoinches: codes((a) => !a.dealLog && lacksOne('surcoinches')(a)),
  }
}

/**
 * A game whose last deal was counted in the journal, past the target, while its document
 * still says it is being played: its end was never written.
 */
export const isStuckOverTarget = (game: { phase: string; target?: number }, events: GameEvent[]): boolean =>
  game.phase === 'playing' &&
  isGameOver(journalScores(events), { ...RULES, target: game.target ?? RULES.target })

/** The codes of the finished games that have no archive: they are in no statistic. */
export function finishedUnarchived(games: { code: string; phase: string }[], archives: Archive[]): string[] {
  const archived = new Set(archives.map((a) => a.code))
  return games.filter((g) => g.phase === 'finished' && !archived.has(g.code)).map((g) => g.code)
}

/** How many documents each version of the analysis has written (`none`: without a version). */
export function countByVersion(documents: { version?: number }[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const { version = 'none' } of documents) counts[version] = (counts[version] ?? 0) + 1
  return counts
}

export interface Workload {
  games: number
  deals: number
}

/** The deals the card-by-card analysis can judge in these games: all of them, and the core team's. */
export function analyzableCount(games: { seating: Seating; events: GameEvent[] }[]): {
  all: Workload
  core: Workload
} {
  const count = (some: typeof games): Workload => ({
    games: some.length,
    deals: some.reduce((n, g) => n + analyzableDeals(g.events, g.seating).length, 0),
  })
  return { all: count(games), core: count(games.filter(isCore)) }
}
