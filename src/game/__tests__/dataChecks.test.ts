import { describe, expect, it } from 'vitest'
import type { Archive, PlayerArchive } from '../archive'
import {
  analyzableCount,
  countByVersion,
  finishedUnarchived,
  isStuckOverTarget,
  lateArchives,
  missingFields,
} from '../dataChecks'
import type { GameEvent } from '../events'
import { DEFAULT_SEATING } from '../players'

const player = (extra: Partial<PlayerArchive> = {}): PlayerArchive =>
  ({
    coinches: 1,
    coinchesWon: 1,
    surcoinches: 0,
    desperateCoinches: 0,
    tricks: 8,
    ...extra,
  }) as PlayerArchive

const archive = (code: string, extra: Partial<Archive> = {}, of: Partial<PlayerArchive> = {}): Archive =>
  ({
    code,
    finishedAt: 1_000_000,
    endedAt: 1_000_000,
    dealLog: [],
    tricksPlayed: 8,
    players: { romain: player(), viv: player(of) },
    ...extra,
  }) as Archive

const ev = (type: string, extra: Record<string, unknown> = {}): GameEvent =>
  ({ type, seq: 0, at: 0, ...extra }) as GameEvent
const counted = (...scores: [number, number][]): GameEvent[] =>
  scores.map((s, i) => ev('deal_done', { dealNumber: i + 1, status: 'made', scores: s }))

describe('archives written long after the end of their game', () => {
  it('keeps those written more than a minute late, the latest first', () => {
    const { late, unknown } = lateArchives([
      archive('AAAA', { finishedAt: 1_060_000 }),
      archive('BBBB', { finishedAt: 1_060_001 }),
      archive('CCCC', { finishedAt: 9_000_000 }),
    ])
    expect(late).toEqual([
      { code: 'CCCC', endedAt: 1_000_000, delay: 8_000_000 },
      { code: 'BBBB', endedAt: 1_000_000, delay: 60_001 },
    ])
    expect(unknown).toEqual([])
  })

  it('cannot tell for an archive that does not know when its game ended', () => {
    const { late, unknown } = lateArchives([archive('AAAA', { finishedAt: 9e9, endedAt: undefined })])
    expect(late).toEqual([])
    expect(unknown).toEqual(['AAAA'])
  })
})

describe('archives that lack a field', () => {
  it('finds nothing in a complete archive', () => {
    expect(missingFields([archive('AAAA')])).toEqual({
      coinchesWon: [],
      desperateCoinches: [],
      surcoinches: [],
      dealLog: [],
      tricks: [],
      mixedCoinches: [],
    })
  })

  it('names the archives of each missing field, one player without it being enough', () => {
    const found = missingFields([
      archive('AAAA', {}, { coinchesWon: undefined }),
      archive('BBBB', {}, { desperateCoinches: undefined }),
      archive('CCCC', { tricksPlayed: undefined }),
      archive('DDDD', {}, { tricks: undefined }),
    ])
    expect(found).toMatchObject({
      coinchesWon: ['AAAA'],
      desperateCoinches: ['BBBB'],
      tricks: ['CCCC', 'DDDD'],
    })
  })

  it('sets apart the archives whose coinches cannot be told from the surcoinches', () => {
    const found = missingFields([
      archive('AAAA', {}, { surcoinches: undefined }),
      archive('BBBB', { dealLog: undefined }),
      archive('CCCC', { dealLog: undefined }, { surcoinches: undefined }),
    ])
    expect(found).toMatchObject({
      surcoinches: ['AAAA', 'CCCC'],
      dealLog: ['BBBB', 'CCCC'],
      mixedCoinches: ['CCCC'],
    })
  })
})

describe('games that did not end properly', () => {
  it('finds a game still in play whose journal has passed the target', () => {
    const events = counted([900, 0], [110, 0])
    expect(isStuckOverTarget({ phase: 'playing' }, events)).toBe(true)
    expect(isStuckOverTarget({ phase: 'finished' }, events)).toBe(false)
    expect(isStuckOverTarget({ phase: 'playing', target: 1500 }, events)).toBe(false)
    expect(isStuckOverTarget({ phase: 'playing' }, counted([900, 0], [100, 0]))).toBe(false)
    expect(isStuckOverTarget({ phase: 'playing', target: 500 }, counted([0, 510]))).toBe(true)
  })

  it('finds the finished games without an archive', () => {
    const games = [
      { code: 'AAAA', phase: 'finished' },
      { code: 'BBBB', phase: 'finished' },
      { code: 'CCCC', phase: 'cancelled' },
    ]
    expect(finishedUnarchived(games, [archive('AAAA')])).toEqual(['BBBB'])
  })
})

describe('what the analysis has done, and has to do', () => {
  it('counts the documents of each version', () => {
    expect(countByVersion([{ version: 1 }, { version: 2 }, { version: 1 }, {}])).toEqual({
      1: 2,
      2: 1,
      none: 1,
    })
  })

  it('counts the deals the analysis can judge, the core team apart', () => {
    const suits = ['s', 'h', 'd', 'c']
    const ranks = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A']
    const played = (n: number, declaration: string): GameEvent[] => [
      ev('deal_started', { dealNumber: n, dealer: 'benel' }),
      ev('contract_set', { taker: 'viv', value: 90, trump: 's', declaration, capot: false, generale: false }),
      ...ranks.flatMap((r, t) => [
        ...DEFAULT_SEATING.map((p, i) =>
          ev('card_played', { player: p, card: r + suits[i], trickNumber: t + 1, position: i }),
        ),
        ev('trick_done', { trickNumber: t + 1, winner: 'viv', cards: [], points: 0 }),
      ]),
      ev('deal_done', { dealNumber: n, status: 'made', scores: [90, 0] }),
    ]
    const events = [...played(1, 's'), ...played(2, 'sa'), ...played(3, 's')]
    const guest = ['romain', 'benel', 'viv', 'lea'] as const
    const withGuest = events.map((e) =>
      'player' in e && e.player === 'roux' ? ({ ...e, player: 'lea' } as GameEvent) : e,
    )
    expect(
      analyzableCount([
        { seating: DEFAULT_SEATING, events },
        { seating: guest, events: withGuest },
      ]),
    ).toEqual({ all: { games: 2, deals: 4 }, core: { games: 1, deals: 2 } })
  })
})
