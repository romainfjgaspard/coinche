import { describe, expect, it } from 'vitest'
import type { Card } from '../cards'
import type { GameEvent } from '../events'
import { DEFAULT_SEATING } from '../players'
import { buildArchive, dealLogOf } from '../archive'

const ev = (type: string, extra: Record<string, unknown> = {}): GameEvent =>
  ({ type, seq: 0, at: 0, ...extra }) as GameEvent

const deal = (
  n: number,
  taker: string,
  value: number,
  status: string,
  scores: [number, number],
  extra: Record<string, unknown> = {},
): GameEvent[] => [
  ev('deal_started', { dealNumber: n, dealer: 'benel' }),
  ev('contract_set', { taker, value, trump: 's', multiplier: 1, capot: false, generale: false }),
  ev('deal_done', {
    dealNumber: n,
    status,
    cardPoints: [81, 81],
    compared: [81, 81],
    scores,
    beloteDeclaredBy: null,
    beloteForgottenBy: null,
    shameStar: null,
    ...extra,
  }),
]

// Viv (équipe 0) prend deux fois, Roux (équipe 1) une fois et chute
const EVENTS: GameEvent[] = [
  ev('game_created', { seating: DEFAULT_SEATING }),
  ...deal(1, 'viv', 90, 'made', [90, 0]),
  ...deal(2, 'roux', 100, 'down', [100, 0], { shameStar: null }),
  ...deal(3, 'viv', 110, 'made', [110, 0], { beloteDeclaredBy: 'viv' }),
  ev('game_over', { scores: [300, 0], winner: 0, deals: 3 }),
]

// Mains distribuées, lues dans le document scellé
const HANDS: Record<number, Record<string, Card[]>> = {
  1: { viv: ['Js', '9s', 'As', '10s', '7h', '8h', '7d', '7c'] },
  2: { roux: ['7s', '8s', '7h', '8h', '9h', '7d', '8d', '7c'] },
  3: { viv: ['Js', '9s', 'As', 'Ks', 'Qs', 'Ah', '7d', '7c'] },
}

describe('archive de fin de partie', () => {
  const a = buildArchive('KDVA', EVENTS, DEFAULT_SEATING, HANDS)

  it('résume le résultat', () => {
    expect(a).toMatchObject({ code: 'KDVA', scores: [300, 0], winner: 0, deals: 3 })
    expect(a.seating).toEqual(DEFAULT_SEATING)
  })

  it("sépare ce que chacun rapporte de ce qu'il offre", () => {
    expect(a.players.viv).toMatchObject({ takes: 2, made: 2, scoredPoints: 200, conceded: 0 })
    expect(a.players.roux).toMatchObject({ takes: 1, downs: 1, scoredPoints: 0, conceded: 100 })
  })

  it('garde la force de main de chaque prise, pour le panache', () => {
    // Viv donne 1 : 4 atouts + valet 3 + neuf 2 = 9
    expect(a.players.viv.detail[0]).toMatchObject({ deal: 1, value: 90, strength: 9, isMade: true })
    // Viv donne 3 : 5 atouts + valet 3 + neuf 2 + as extérieur 2 + 5e atout 1 + chicane trèfle… non, trèfle présent
    expect(a.players.viv.detail[1].strength).toBeGreaterThan(a.players.viv.detail[0].strength!)
  })

  it("laisse la force indéfinie quand la main n'a pas pu être lue", () => {
    const noHands = buildArchive('KDVA', EVENTS, DEFAULT_SEATING, {})
    expect(noHands.players.viv.detail[0].strength).toBeNull()
  })

  it('relève belotes et joueurs sans prise', () => {
    expect(a.players.viv.belotesDeclared).toBe(1)
    expect(a.players.benel).toMatchObject({ takes: 0, scoredPoints: 0, detail: [] })
  })

  it('compte les plis ramassés par chacun, et les plis joués', () => {
    const trick = (winner: string) => ev('trick_done', { winner, cards: [], points: 0 })
    const withTricks = buildArchive(
      'KDVA',
      [...EVENTS.slice(0, -1), trick('viv'), trick('viv'), trick('roux'), EVENTS.at(-1)!],
      DEFAULT_SEATING,
      HANDS,
    )
    expect(withTricks.tricksPlayed).toBe(3)
    expect(withTricks.players.viv.tricks).toBe(2)
    expect(withTricks.players.roux.tricks).toBe(1)
    expect(withTricks.players.benel.tricks).toBe(0)
  })
})

describe('le résumé des donnes et les coinches de désespoir', () => {
  // Objectif 100 pour aller vite. Viv (équipe 0) prend deux fois, Roux (équipe 1) coinche
  // les deux fois : la seconde, Viv gagnait la partie en faisant son contrat.
  const coinched = (n: number, at: number, value: number, scores: [number, number]): GameEvent[] => [
    ev('deal_started', { dealNumber: n, dealer: 'benel', at }),
    ev('bid', { player: 'viv', round: 1, entry: { kind: 'contract', player: 'viv', value, suit: 's' } }),
    ev('coinche', { player: 'roux' }),
    ev('contract_set', { taker: 'viv', value, trump: 's', multiplier: 2, capot: false, generale: false }),
    ev('deal_done', {
      // Counted three seconds after it was dealt.
      at: at + 3000,
      dealNumber: n,
      status: 'made',
      cardPoints: [100, 62],
      compared: [100, 62],
      scores,
      beloteDeclaredBy: null,
      beloteForgottenBy: null,
      shameStar: null,
    }),
  ]
  const events: GameEvent[] = [
    ev('game_created', { seating: DEFAULT_SEATING }),
    ...coinched(1, 1000, 90, [180, 0]),
    ...coinched(2, 5000, 80, [160, 0]),
    ev('game_over', { scores: [340, 0], winner: 0, deals: 2, at: 9000 }),
  ]
  const a = buildArchive('DSPR', events, DEFAULT_SEATING, {}, [], 100)

  it('garde chaque donne : paroles, contrat, résultat, heure', () => {
    expect(a.dealLog).toHaveLength(2)
    expect(a.dealLog![0]).toMatchObject({ dealNumber: 1, at: 1000, taker: 'viv', value: 90, multiplier: 2 })
    expect(a.dealLog![0].bids).toEqual([
      { kind: 'contract', player: 'viv', value: 90, suit: 's' },
      { kind: 'coinche', player: 'roux' },
    ])
    expect(a.dealLog![1]).toMatchObject({ status: 'made', scores: [160, 0] })
  })

  it('dates the start at the first deal dealt, and the end at the count of the last deal', () => {
    expect(a.startedAt).toBe(1000)
    // Not at the `game_over` event (9000): it is a write apart, that another phone may make
    // much later when the one that counted the last deal vanished in between.
    expect(a.endedAt).toBe(8000)
  })

  it('keeps that end when the end of the game was written a day after the last deal', () => {
    const late = buildArchive(
      'LATE',
      [
        ...events.slice(0, -1),
        ev('game_over', { scores: [340, 0], winner: 0, deals: 2, at: 8000 + 86_400_000 }),
      ],
      DEFAULT_SEATING,
      {},
      [],
      100,
    )
    expect(late.endedAt).toBe(8000)
  })

  it('gives no end to a game whose journal has no end of game', () => {
    expect(buildArchive('OPEN', events.slice(0, -1), DEFAULT_SEATING, {}, [], 100).endedAt).toBeUndefined()
  })

  it('met à part la coinche qui ne coûtait rien', () => {
    // Donne 1 : 0 + 90 ne dépasse pas 100, la coinche compte. Donne 2 : 180 + 80, si.
    expect(a.dealLog!.map((d) => d.desperate)).toEqual([false, true])
    expect(a.players.roux).toMatchObject({ coinches: 1, coinchesWon: 0, desperateCoinches: 1 })
  })

  it('draws the same summary from the journal alone, for the game in progress', () => {
    expect(dealLogOf(events, DEFAULT_SEATING, 100)).toEqual(a.dealLog)
  })

  it('no longer writes the roles: they are read from the summary', () => {
    for (const p of Object.values(a.players)) expect(p.roles).toBeUndefined()
  })
})

describe('coinches and surcoinches, each in its own count', () => {
  const said = (player: string, entry: Record<string, unknown>, thinkMs?: number): GameEvent =>
    ev('bid', { player, round: 1, entry: { player, ...entry }, ...(thinkMs ? { thinkMs } : {}) })
  const counted = (n: number, status: string, scores: [number, number]): GameEvent =>
    ev('deal_done', {
      dealNumber: n,
      status,
      cardPoints: [100, 62],
      compared: [100, 62],
      scores,
      beloteDeclaredBy: null,
      beloteForgottenBy: null,
      shameStar: null,
    })
  // Romain and Viv against Benel and Roux.
  const events: GameEvent[] = [
    ev('game_created', { seating: DEFAULT_SEATING }),
    // Viv's 90 is coinched by Roux; Viv lets it play, Romain surcoinches; made.
    ev('deal_started', { dealNumber: 1, dealer: 'benel' }),
    said('viv', { kind: 'contract', value: 90, suit: 's' }, 2000),
    ev('coinche', { player: 'roux' }),
    said('viv', { kind: 'pass' }, 1500),
    ev('surcoinche', { player: 'romain' }),
    ev('contract_set', { taker: 'viv', value: 90, trump: 's', multiplier: 4, capot: false, generale: false }),
    counted(1, 'made', [360, 0]),
    // Benel's 80 is coinched by Viv; Benel and Roux both let it play; down.
    ev('deal_started', { dealNumber: 2, dealer: 'roux' }),
    said('romain', { kind: 'pass' }, 1000),
    said('benel', { kind: 'contract', value: 80, suit: 'h' }, 3000),
    ev('coinche', { player: 'viv' }),
    said('benel', { kind: 'pass' }, 700),
    said('roux', { kind: 'pass' }, 900),
    ev('contract_set', {
      taker: 'benel',
      value: 80,
      trump: 'h',
      multiplier: 2,
      capot: false,
      generale: false,
    }),
    counted(2, 'down', [320, 0]),
    ev('game_over', { scores: [680, 0], winner: 0, deals: 2 }),
  ]
  const a = buildArchive('SURC', events, DEFAULT_SEATING, {})

  it('gives the coinche to the one who coinched, and nothing to the one who surcoinched', () => {
    expect(a.players.roux).toMatchObject({ coinches: 1, coinchesWon: 0, surcoinches: 0, surcoinchesWon: 0 })
    expect(a.players.romain).toMatchObject({ coinches: 0, coinchesWon: 0, surcoinches: 1, surcoinchesWon: 1 })
    expect(a.players.viv).toMatchObject({ coinches: 1, coinchesWon: 1, surcoinches: 0 })
  })

  it('keeps out of the calls and of the bidding times the passes that let a coinche play', () => {
    expect(a.players.viv.calls).toEqual({ '90': 1 })
    expect(a.players.benel.calls).toEqual({ '80': 1 })
    expect(a.players.roux.calls).toBeUndefined()
    expect(a.players.romain.calls).toEqual({ pass: 1 })
    expect(a.players.viv.times!.bids).toEqual([2])
    expect(a.players.benel.times!.bids).toEqual([3])
    expect(a.players.roux.times).toBeUndefined()
    expect(a.players.viv.thinkTime!.bids).toEqual({ total: 2000, n: 1, max: 2000 })
    expect(a.players.benel.thinkTime!.bids).toEqual({ total: 3000, n: 1, max: 3000 })
    expect(a.players.roux.thinkTime).toBeUndefined()
  })
})

describe('the finesses of the archive', () => {
  // Benel deals, Romain leads; hearts are trumps. Viv keeps the ace of spades on the first
  // trick and drops it on the second, over the ten of Roux, an opponent.
  const ev2 = (type: string, extra: Record<string, unknown>): GameEvent =>
    ({ type, seq: 0, at: 0, ...extra }) as GameEvent
  const play = (player: string, card: Card, trickNumber: number) =>
    ev2('card_played', { player, card, trickNumber })
  const tricks: Array<Array<[string, Card]>> = [
    [
      ['romain', 'Ks'],
      ['benel', '7s'],
      ['viv', '9s'],
      ['roux', '8s'],
    ],
    [
      ['romain', 'Qs'],
      ['benel', 'Js'],
      ['viv', 'As'],
      ['roux', '10s'],
    ],
  ]
  const events: GameEvent[] = [
    ev2('game_created', { seating: DEFAULT_SEATING }),
    ev2('deal_started', { dealNumber: 1, dealer: 'benel' }),
    ev2('contract_set', {
      taker: 'romain',
      value: 80,
      trump: 'h',
      declaration: 'h',
      multiplier: 1,
      capot: false,
      generale: false,
    }),
    ...tricks.flatMap((t, i) => t.map(([p, c]) => play(p, c, i + 1))),
  ]

  it('counts the finesses tried, failed and the tens taken, and no longer the old « won »', () => {
    const a = buildArchive('IMPS', events, DEFAULT_SEATING, {})
    expect(a.players.viv).toMatchObject({ finesses: 1, finessesFailed: 0, finessesTenTaken: 1 })
    expect(a.players.romain).toMatchObject({ finesses: 0, finessesFailed: 0, finessesTenTaken: 0 })
    for (const p of Object.values(a.players)) expect(p.finessesWon).toBeUndefined()
  })
})
