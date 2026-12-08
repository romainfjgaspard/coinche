import { describe, expect, it } from 'vitest'
import { type BiddingEntry, apply, newBidding } from '../../game/bidding'
import type { GameEvent } from '../../game/events'
import type { Seating } from '../../game/players'
import {
  beloteCompleted,
  coincheFacts,
  enculetteFacts,
  fallsByTeam,
  firstClear,
  fitIn,
  openSides,
  roomMargins,
  sideOfSeat,
} from '../tableScene'

const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const bids = (entries: BiddingEntry[]) =>
  entries.reduce((state, entry) => apply(state, entry), newBidding('roux', SEATING))
const made80 = bids([
  { kind: 'pass', player: 'romain' },
  { kind: 'contract', player: 'benel', value: 80, suit: 'h' },
  { kind: 'pass', player: 'viv' },
  { kind: 'pass', player: 'roux' },
  { kind: 'pass', player: 'romain' },
])
const base = {
  phase: 'playing' as const,
  dealNumber: 5,
  scores: [340, 260] as [number, number],
  seating: SEATING,
  me: 'viv',
  bidding: made80,
  dealScores: null,
  winner: null,
}

describe('coincheFacts', () => {
  it('seats the four players around me, each with their seat at the table', () => {
    expect(coincheFacts(base).seats).toEqual([
      { seat: 'me', index: 2 },
      { seat: 'left', index: 3 },
      { seat: 'top', index: 0 },
      { seat: 'right', index: 1 },
    ])
  })

  it('gives the two sides, mine first, with their scores', () => {
    expect(coincheFacts(base).sides).toEqual([
      { label: 'Nous', tone: 'us', score: 340, seat: null, initials: 'VIV ROM' },
      { label: 'Eux', tone: 'them', score: 260, seat: null, initials: 'ROU BEN' },
    ])
    expect(coincheFacts({ ...base, me: 'benel' }).sides.map((s) => s.score)).toEqual([260, 340])
  })

  it('lays the stake of the contract, by the seat of its taker', () => {
    expect(coincheFacts(base).stake).toEqual({ value: 80, multiplier: 1, taker: 'right' })
    expect(coincheFacts({ ...base, me: 'romain' }).stake?.taker).toBe('left')
  })

  it('lays no stake before the contract falls', () => {
    expect(coincheFacts({ ...base, phase: 'bidding', bidding: bids([]) }).stake).toBeNull()
    expect(coincheFacts({ ...base, phase: 'lobby', bidding: null }).stake).toBeNull()
  })

  it('names the side that scored the deal, once it is counted', () => {
    expect(coincheFacts(base).dealWinner).toBeNull()
    const down = { ...base, phase: 'scoring' as const, dealScores: [160, 0] as [number, number] }
    expect(coincheFacts(down).dealWinner).toBe(0)
    expect(coincheFacts({ ...down, me: 'benel' }).dealWinner).toBe(1)
  })

  it('names the side that won the game, once it is over', () => {
    expect(coincheFacts(base).winners).toEqual([])
    const over = { ...base, phase: 'finished' as const, winner: 0 as const }
    expect(coincheFacts(over).winners).toEqual([0])
    expect(coincheFacts({ ...over, me: 'benel' }).winners).toEqual([1])
  })

  it('signs each side with the initials of its players, from their names', () => {
    const names = { romain: 'Romain', benel: 'Bénel', viv: 'Viv', roux: 'Roux' }
    expect(coincheFacts({ ...base, names }).sides.map((s) => s.initials)).toEqual(['VIV ROM', 'ROU BEN'])
  })

  it('counts the falls of each side, mine first, none by default', () => {
    expect(coincheFacts(base).falls).toEqual([0, 0])
    // Teams: romain and viv (0), benel and roux (1); Viv is me.
    expect(coincheFacts({ ...base, falls: [2, 1] }).falls).toEqual([2, 1])
    expect(coincheFacts({ ...base, me: 'benel', falls: [2, 1] }).falls).toEqual([1, 2])
  })

  it('tells nothing of a trick gathered before one is', () => {
    expect(coincheFacts(base).gathered).toBeNull()
  })

  it('names the side a gathered trick scores for, mine first', () => {
    const gathered = { count: 3, seat: 'left' as const, team: 1, points: 25, beloteTeam: null }
    expect(coincheFacts({ ...base, gathered }).gathered).toEqual({
      count: 3,
      dealNumber: 5,
      seat: 'left',
      side: 1,
      points: 25,
      belote: null,
    })
    expect(
      coincheFacts({ ...base, me: 'benel', gathered: { ...gathered, beloteTeam: 1 } }).gathered,
    ).toMatchObject({
      side: 0,
      belote: 0,
    })
  })
})

describe('enculetteFacts', () => {
  const enc = {
    phase: 'playing' as const,
    dealNumber: 3,
    seating: ['romain', 'benel', 'viv'] as [string, string, string],
    me: 'benel',
    totals: { romain: 120, benel: 102, viv: 102 },
    names: { romain: 'Romain', benel: 'Benel', viv: 'Viv' } as Record<string, string>,
    winners: [] as string[],
  }

  it('seats me and the two others on my left and my right', () => {
    expect(enculetteFacts(enc).seats).toEqual([
      { seat: 'me', index: 1 },
      { seat: 'left', index: 2 },
      { seat: 'right', index: 0 },
    ])
  })

  it('gives one side per player, each at their seat, and never a stake', () => {
    const facts = enculetteFacts(enc)
    expect(facts.sides).toEqual([
      { label: 'Benel', tone: 'player', score: 102, seat: 'me', initials: 'BEN' },
      { label: 'Viv', tone: 'player', score: 102, seat: 'left', initials: 'VIV' },
      { label: 'Romain', tone: 'player', score: 120, seat: 'right', initials: 'ROM' },
    ])
    expect(facts.stake).toBeNull()
    expect(facts.falls).toEqual([0, 0, 0])
    expect(facts.dealWinner).toBeNull()
    expect(facts.players).toBe(3)
  })

  it('names the player a gathered trick went to, by their side', () => {
    expect(enculetteFacts(enc).gathered).toBeNull()
    const gathered = { count: 2, winner: 'romain', points: 14 }
    expect(enculetteFacts({ ...enc, gathered }).gathered).toEqual({
      count: 2,
      dealNumber: 3,
      seat: 'right',
      side: 2,
      points: 14,
      belote: null,
    })
  })

  it('names the players who won the game, by their side', () => {
    expect(enculetteFacts(enc).winners).toEqual([])
    expect(enculetteFacts({ ...enc, phase: 'finished', winners: ['viv', 'benel'] }).winners).toEqual([0, 1])
  })
})

describe('fitIn', () => {
  const glass = { wished: 24, least: 18, width: 1, height: 1.6 }

  it('lays an object at the size wished when the place is roomy', () => {
    expect(fitIn({ x: 4, y: 10, w: 40, h: 60 }, glass)).toBe(24)
  })

  it('shrinks it to the place, by its width or its height', () => {
    expect(fitIn({ x: 4, y: 10, w: 20, h: 60 }, glass)).toBe(20)
    expect(fitIn({ x: 4, y: 10, w: 40, h: 32 }, glass)).toBe(20)
  })

  it('leaves it out when it would be too small, or the place reaches out of the surface', () => {
    expect(fitIn({ x: 4, y: 10, w: 12, h: 60 }, glass)).toBeNull()
    expect(fitIn({ x: 4, y: -6, w: 40, h: 60 }, glass)).toBeNull()
    expect(fitIn({ x: -2, y: 10, w: 40, h: 60 }, glass)).toBeNull()
  })
})

describe('firstClear', () => {
  const taken = [
    { x: 0, y: 0, w: 100, h: 100 },
    { x: 200, y: 0, w: 50, h: 50 },
  ]

  it('takes the first free place that touches none of the places already taken', () => {
    expect(
      firstClear(
        [
          { x: 50, y: 50, w: 100, h: 100 },
          { x: 120, y: 0, w: 60, h: 60 },
          { x: 300, y: 0, w: 60, h: 60 },
        ],
        taken,
      ),
    ).toEqual({ x: 120, y: 0, w: 60, h: 60 })
  })

  it('takes none when every one touches a place taken, or is missing', () => {
    expect(firstClear([null, { x: 210, y: 10, w: 10, h: 10 }], taken)).toBeNull()
  })
})

describe('sideOfSeat', () => {
  it('puts me and my partner on one side at the coinche, each player on their own at the enculette', () => {
    const coinche = coincheFacts({
      phase: 'playing',
      dealNumber: 1,
      scores: [0, 0],
      seating: ['romain', 'benel', 'viv', 'roux'],
      me: 'romain',
      bidding: null,
      dealScores: null,
      winner: null,
    })
    expect((['me', 'left', 'top', 'right'] as const).map((s) => sideOfSeat(coinche, s))).toEqual([0, 1, 0, 1])
    const enc = enculetteFacts({
      phase: 'playing',
      dealNumber: 1,
      seating: ['romain', 'benel', 'viv'],
      me: 'benel',
      totals: {},
      names: { romain: 'Romain', benel: 'Benel', viv: 'Viv' },
      winners: [],
    })
    expect((['me', 'left', 'right'] as const).map((s) => sideOfSeat(enc, s))).toEqual([0, 1, 2])
  })
})

describe('openSides', () => {
  const box = { x: 0, y: 0, w: 10, h: 10 }

  it("opens a margin's corner or side onto the screen's edges, unless it says otherwise", () => {
    expect(openSides({ box, from: 'top-left' })).toEqual(['left', 'top'])
    expect(openSides({ box, from: 'bottom-right' })).toEqual(['right', 'bottom'])
    expect(openSides({ box, from: 'left' })).toEqual(['left'])
    expect(openSides({ box, from: 'top-right', open: ['right'] })).toEqual(['right'])
  })
})

describe('roomMargins', () => {
  /** A 1920 × 1080 screen's table, as `useTableLayout` lays it out. */
  const pc = {
    u: 1,
    width: 1920,
    height: 1080,
    header: 64,
    felt: { x: 180, y: 207, w: 1560, h: 664 },
    rim: 16,
    cardW: 172,
    handStep: 107,
    fanW: 92,
    fanStep: 51,
  }

  it("lays the room's foot either side of my hand, in the felt's frame", () => {
    const [bottomLeft, bottomRight] = roomMargins(pc, 340)
    const hand = (172 + 7 * 107) / 2
    expect(bottomLeft).toEqual({
      box: { x: -196, y: 664 - 16, w: 960 - hand - 12, h: 1080 - 871 },
      from: 'bottom-left',
    })
    expect(bottomRight.box.x + bottomRight.box.w).toBe(1920 - 196)
    expect(bottomRight.from).toBe('bottom-right')
  })

  it("lays the room's top under the header, between its corners and my partner's hand", () => {
    const [, , topLeft, topRight] = roomMargins(pc, 340)
    const fan = (92 + 7 * 51) / 2
    expect(topLeft).toEqual({
      box: { x: 170 - 196, y: 64 - 223, w: 960 - fan - 12 - 170, h: 207 - 10 - 64 },
      from: 'top',
      open: [],
    })
    expect(topRight).toEqual({
      box: { x: 960 + fan + 12 - 196, y: 64 - 223, w: 960 - fan - 12 - 170, h: 207 - 10 - 64 },
      from: 'top',
      open: [],
    })
  })

  it("lays the room's top corners and sides beside the felt, from the header down to the side players' hands", () => {
    const [, , , , left, right, ...more] = roomMargins(pc, 340)
    expect(left).toEqual({
      box: { x: -196, y: 64 - 223, w: 170, h: 340 - 12 - 64 },
      from: 'top-left',
      open: ['left'],
    })
    expect(right).toEqual({
      box: { x: 1920 - 170 - 196, y: 64 - 223, w: 170, h: 340 - 12 - 64 },
      from: 'top-right',
      open: ['right'],
    })
    expect(more).toEqual([])
  })
})

describe('fallsByTeam', () => {
  const ev = (e: object) => e as GameEvent
  const contract = (taker: string) =>
    ev({ type: 'contract_set', taker, value: 80, trump: 'h', multiplier: 1 })
  const done = (status: string) => ev({ type: 'deal_done', status })

  it("counts each deal whose taker fell against the taker's team", () => {
    const events = [
      contract('benel'),
      done('down'),
      contract('viv'),
      done('made'),
      contract('roux'),
      done('down'),
    ]
    expect(fallsByTeam(events, SEATING)).toEqual([0, 2])
    expect(fallsByTeam([...events, contract('romain'), done('down')], SEATING)).toEqual([1, 2])
  })

  it('counts nothing before a deal is done', () => {
    expect(fallsByTeam([contract('benel')], SEATING)).toEqual([0, 0])
  })
})

describe('beloteCompleted', () => {
  const trick = (...plays: [string, string][]) => ({
    plays: plays.map(([player, card]) => ({ player, card })),
  })

  it("holds the rebelote: the second of the declarer's king and queen of trumps", () => {
    const first = trick(['viv', 'Kh'], ['roux', '7h'], ['romain', '8h'], ['benel', '9h'])
    const second = trick(['viv', 'Qh'], ['roux', '7s'], ['romain', '8s'], ['benel', '9s'])
    expect(beloteCompleted([first], 'h', 'viv')).toBe(false)
    expect(beloteCompleted([first, second], 'h', 'viv')).toBe(true)
    expect(beloteCompleted([first, second, trick(['viv', 'As'])], 'h', 'viv')).toBe(false)
  })

  it('holds no belote without a declarer, nor without trumps', () => {
    const both = trick(['viv', 'Kh'], ['viv', 'Qh'])
    expect(beloteCompleted([both], 'h', null)).toBe(false)
    expect(beloteCompleted([both], null, 'viv')).toBe(false)
  })
})
