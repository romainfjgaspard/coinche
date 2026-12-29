import { describe, expect, it } from 'vitest'
import type { BiddingEntry } from '../bidding'
import type { GameEvent } from '../events'
import { DEFAULT_SEATING, type PlayerId } from '../players'
import {
  TIME_BOUNDS,
  addDistribution,
  bidGaps,
  averageBidOf,
  histogram,
  timeLabel,
  bidDistribution,
  timeSpread,
  timesByPlayer,
  topBand,
} from '../statsBidding'

// Placement par défaut : Romain et Viv contre Benel et Roux.
let seq = 0
const ev = (e: Record<string, unknown>): GameEvent => ({ ...e, seq: seq++, at: 0 }) as GameEvent
const deal = (n: number) => ev({ type: 'deal_started', dealNumber: n, dealer: 'roux', cut: 3 })
const said = (entry: BiddingEntry, thinkMs?: number) =>
  ev({
    type: 'bid',
    player: entry.player,
    round: 1,
    entry,
    ...(thinkMs !== undefined ? { thinkMs } : {}),
  })
const pass = (p: PlayerId) => said({ kind: 'pass', player: p })
const bid = (p: PlayerId, value: number, suit: 's' | 'h' | 'd' | 'c') =>
  said({ kind: 'contract', player: p, value, suit })
const contract = (
  taker: PlayerId,
  value: number,
  suit: 's' | 'h' | 'd' | 'c',
  extra: Record<string, unknown> = {},
) =>
  ev({
    type: 'contract_set',
    taker,
    value,
    trump: suit,
    declaration: suit,
    multiplier: 1,
    capot: false,
    generale: false,
    ...extra,
  })
const end = (status: string, compared: [number, number], extra: Record<string, unknown> = {}) =>
  ev({
    type: 'deal_done',
    dealNumber: 0,
    status,
    cardPoints: compared,
    compared,
    scores: [0, 0],
    beloteDeclaredBy: null,
    beloteForgottenBy: null,
    shameStar: null,
    ...extra,
  })

describe('répartition des annonces', () => {
  it('compte chaque prise de parole, passes comprises', () => {
    const r = bidDistribution([
      deal(1),
      bid('romain', 80, 's'),
      pass('benel'),
      bid('viv', 90, 's'),
      pass('roux'),
      bid('romain', 100, 's'),
      pass('benel'),
      pass('viv'),
      pass('roux'),
      said({ kind: 'capot', player: 'romain', declaration: 's' }),
    ])
    expect(r.get('romain')).toEqual({ '80': 1, '100': 1, capot: 1 })
    expect(r.get('benel')).toEqual({ pass: 2 })
    expect(averageBidOf(r.get('romain')!)).toBe(90)
    expect(addDistribution({ pass: 1, '80': 2 }, { pass: 3 })).toEqual({ pass: 4, '80': 2 })
  })
})

describe('the passes that let a coinche play', () => {
  // Romain says 80 spades, Benel coinches, Romain and Viv both let it play.
  const coinched = [
    deal(1),
    said({ kind: 'contract', player: 'romain', value: 80, suit: 's' }, 2000),
    ev({ type: 'coinche', player: 'benel' }),
    said({ kind: 'pass', player: 'romain' }, 1200),
    said({ kind: 'pass', player: 'viv' }, 800),
    // The next deal starts with an open bidding again.
    deal(2),
    said({ kind: 'pass', player: 'romain' }, 4000),
  ]

  it('are not counted among the announcements: one announcement, and no pass for the taking side', () => {
    const r = bidDistribution(coinched)
    expect(r.get('romain')).toEqual({ '80': 1, pass: 1 })
    expect(r.get('viv')).toBeUndefined()
    expect(bidDistribution(coinched.slice(0, 5)).get('romain')).toEqual({ '80': 1 })
  })

  it('are not thinking times to bid', () => {
    const t = timesByPlayer(coinched)
    expect(t.get('romain')!.bids).toEqual([2, 4])
    expect(t.get('viv')).toBeUndefined()
  })
})

describe("écart à l'annonce", () => {
  it("points faits moins l'annonce, séparés entre réussis et chutés ; capot à part", () => {
    const r = bidGaps(
      [
        deal(1),
        contract('romain', 100, 's'),
        end('made', [112, 50]),
        deal(2),
        contract('benel', 90, 'h'),
        end('down', [120, 42]),
        deal(3),
        contract('romain', 80, 'd'),
        end('made', [95, 67]),
        deal(4),
        contract('romain', 250, 's', { capot: true }),
        end('capot', [252, 0]),
      ],
      DEFAULT_SEATING,
    )
    expect(r.get('romain')).toEqual({ madeGaps: [12, 15], downs: [] })
    expect(r.get('benel')).toEqual({ madeGaps: [], downs: [-48] })
  })
})

describe('temps de réflexion', () => {
  it('garde chaque temps mesuré, en secondes, et en fait une distribution', () => {
    const t = timesByPlayer([deal(1), said({ kind: 'pass', player: 'viv' }, 1234), pass('roux')])
    expect(t.get('viv')).toEqual({ bids: [1.2], cards: [] })
    expect(t.get('roux')).toBeUndefined()
    const h = histogram([1, 1.5, 3, 25, 50], TIME_BOUNDS, timeLabel)
    expect(h.map((x) => x.count)).toEqual([2, 1, 0, 0, 1, 1])
    expect(h[0]).toMatchObject({ label: '< 2', share: 40 })
    expect(h.at(-1)!.label).toBe('> 40')
  })
})

describe('time spent or decisions, band by band', () => {
  it('counts the decisions of each band, or the seconds spent in it', () => {
    // Bands: < 2, 2–5, 5–10, 10–20, 20–40, > 40.
    const values = [1, 1, 1, 1, 30, 30, 30, 30]
    expect(timeSpread(values, 'decisions')).toEqual([4, 0, 0, 0, 4, 0])
    expect(timeSpread(values, 'time')).toEqual([4, 0, 0, 0, 120, 0])
  })

  it('puts a bound in the band it opens, and the longest thoughts in the last band', () => {
    expect(timeSpread([2, 5, 40, 95], 'decisions')).toEqual([0, 1, 1, 0, 0, 2])
    expect(timeSpread([2, 5, 40, 95], 'time')).toEqual([0, 2, 5, 0, 0, 135])
  })

  it('gives empty bands for no measure', () => {
    expect(timeSpread([], 'time')).toEqual([0, 0, 0, 0, 0, 0])
  })
})

describe('the band a row weighs most in', () => {
  it('is the one with the largest share, written as a whole percentage of the row', () => {
    expect(topBand([4, 0, 0, 0, 120, 0])).toEqual({ band: 4, share: 97 })
    expect(topBand([4, 0, 0, 0, 4, 0])).toEqual({ band: 0, share: 50 })
  })

  it('is none for a row without any measure', () => {
    expect(topBand([0, 0, 0])).toBeNull()
    expect(topBand([])).toBeNull()
  })
})
