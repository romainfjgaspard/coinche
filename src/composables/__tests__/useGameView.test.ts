import { describe, expect, it } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import type { GameEvent } from '../../game/events'
import type { GameSource } from '../../game/gameView'
import type { Seating } from '../../game/players'
import { noAnalyses, sessionSource, useGameView } from '../useGameView'

const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']

const ev = (type: string, extra: Record<string, unknown> = {}): GameEvent =>
  ({ type, seq: 0, at: 0, ...extra }) as GameEvent

/** A deal taken and made by `taker`, its points to `scores`. */
const deal = (n: number, taker: string, value: number, scores: [number, number]): GameEvent[] => [
  ev('deal_started', { dealNumber: n, dealer: 'benel' }),
  ev('bid', { player: taker, entry: { kind: 'contract', player: taker, value, suit: 's' } }),
  ev('contract_set', { taker, value, trump: 's', multiplier: 1, capot: false, generale: false }),
  ev('deal_done', {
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

const source = (events: GameEvent[], extra: Partial<GameSource> = {}): GameSource => ({
  events,
  seating: SEATING,
  dealer: 'benel',
  target: 1000,
  blitz: false,
  us: 0,
  me: 'romain',
  ...extra,
})

describe('the "Partie" view of a game', () => {
  it('stays live: an event arrives, the figures move', async () => {
    const events = ref<GameEvent[]>(deal(1, 'viv', 90, [90, 0]))
    const view = useGameView(() => source(events.value), noAnalyses())
    expect(view.dealsPlayed.value).toBe(1)
    expect(view.scoreCurve.value.at(-1)?.scores).toEqual([90, 0])
    expect(view.playerTallies.value.get('viv')?.takes).toBe(1)

    events.value = [...events.value, ...deal(2, 'benel', 100, [0, 100])]
    await nextTick()
    expect(view.dealsPlayed.value).toBe(2)
    expect(view.scoreCurve.value.at(-1)?.scores).toEqual([90, 100])
    expect(view.playerTallies.value.get('benel')?.takes).toBe(1)
    expect(view.dealLog.value.map((d) => d.taker)).toEqual(['viv', 'benel'])
  })

  it('puts the point of view first: me, my partner, then the others, in our colours', () => {
    const view = useGameView(() => source([], { me: 'benel', us: 1 }), noAnalyses())
    expect(view.players.value).toEqual(['benel', 'roux', 'viv', 'romain'])
    expect(view.them.value).toBe(0)
    expect(view.teamPlayers(1)).toEqual(['benel', 'roux'])
    expect(Object.keys(view.playerColors.value)).toEqual(['benel', 'roux', 'viv', 'romain'])
  })

  it('does not recompute a figure whose part of the source has not changed', async () => {
    const events = ref<GameEvent[]>(deal(1, 'viv', 90, [90, 0]))
    const us = ref<0 | 1>(0)
    const view = useGameView(() => source(events.value, { us: us.value }), noAnalyses())
    const first = view.dealSummaries.value
    us.value = 1
    await nextTick()
    expect(view.them.value).toBe(0)
    expect(view.dealSummaries.value).toBe(first)
  })

  it('reads the scores where the curve reads them: in the journal', async () => {
    const events = ref<GameEvent[]>([])
    const view = useGameView(() => source(events.value), noAnalyses())
    expect(view.scores.value).toEqual([0, 0])

    // A deal is counted in the journal: the headline follows at once, with the curve.
    events.value = [...deal(1, 'viv', 90, [90, 0]), ...deal(2, 'benel', 100, [0, 100])]
    await nextTick()
    expect(view.scores.value).toEqual([90, 100])
    expect(view.scores.value).toEqual(view.scoreCurve.value.at(-1)?.scores)
  })

  describe('the coinches of a game, counted once', () => {
    const bid = (player: string, value: number): GameEvent =>
      ev('bid', { player, entry: { kind: 'contract', player, value, suit: 's' } })
    const contract = (taker: string, value: number, multiplier: number): GameEvent =>
      ev('contract_set', { taker, value, trump: 's', multiplier, capot: false, generale: false })
    const done = (n: number, status: string, scores: [number, number]): GameEvent =>
      ev('deal_done', {
        dealNumber: n,
        status,
        cardPoints: [81, 81],
        compared: [81, 81],
        scores,
        beloteDeclaredBy: null,
        beloteForgottenBy: null,
        shameStar: null,
      })
    // Romain and Viv against Benel and Roux, in 300 points.
    const events: GameEvent[] = [
      // Romain coinches Roux's 100, which fails: a coinche won.
      ev('deal_started', { dealNumber: 1, dealer: 'benel' }),
      bid('roux', 100),
      ev('coinche', { player: 'romain' }),
      contract('roux', 100, 2),
      done(1, 'down', [200, 0]),
      // Benel coinches Viv's 90, Viv surcoinches and makes it: a coinche lost, a surcoinche won.
      ev('deal_started', { dealNumber: 2, dealer: 'viv' }),
      bid('viv', 90),
      ev('coinche', { player: 'benel' }),
      ev('surcoinche', { player: 'viv' }),
      contract('viv', 90, 4),
      done(2, 'made', [50, 0]),
      // At 250, Romain wins the game by making his 80: Roux's coinche is a desperate one.
      ev('deal_started', { dealNumber: 3, dealer: 'roux' }),
      bid('romain', 80),
      ev('coinche', { player: 'roux' }),
      contract('romain', 80, 2),
      done(3, 'down', [0, 160]),
      // The deal in progress, coinched: nothing is known of it yet.
      ev('deal_started', { dealNumber: 4, dealer: 'romain' }),
      bid('benel', 80),
      ev('coinche', { player: 'viv' }),
      contract('benel', 80, 2),
    ]
    const view = useGameView(() => source(events, { target: 300 }), noAnalyses())
    const sumOf = (players: string[], key: 'coinches' | 'coinchesWon' | 'surcoinches' | 'surcoinchesWon') =>
      players.reduce((s, p) => s + (view.bidding.value.get(p)?.[key] ?? 0), 0)

    it('gives the team table the figures of the bidding block', () => {
      const [romainViv, benelRoux] = view.teamBidding.value
      expect(romainViv).toMatchObject({ coinches: 1, coinchesWon: 1, surcoinches: 1, surcoinchesWon: 1 })
      expect(benelRoux).toMatchObject({ coinches: 1, coinchesWon: 0, surcoinches: 0, surcoinchesWon: 0 })
      for (const key of ['coinches', 'coinchesWon', 'surcoinches', 'surcoinchesWon'] as const) {
        expect(romainViv[key]).toBe(sumOf(['romain', 'viv'], key))
        expect(benelRoux[key]).toBe(sumOf(['benel', 'roux'], key))
      }
    })

    it('gives the « Coinches » card the same figures, the desperate coinche and the surcoinche aside', () => {
      const all = ['romain', 'viv', 'benel', 'roux']
      const laid = view.coinches.value
      const counted = laid.filter((c) => c.kind === 'coinche' && !c.desperate)
      const surcoinches = laid.filter((c) => c.kind === 'surcoinche')
      expect(counted).toHaveLength(sumOf(all, 'coinches'))
      expect(counted.filter((c) => c.won)).toHaveLength(sumOf(all, 'coinchesWon'))
      expect(surcoinches).toHaveLength(sumOf(all, 'surcoinches'))
      expect(surcoinches.filter((c) => c.won)).toHaveLength(sumOf(all, 'surcoinchesWon'))
      expect(laid.filter((c) => c.desperate).map((c) => c.player)).toEqual(['roux'])
    })

    it('leaves the deal in progress out of all three', () => {
      expect(view.coinches.value.map((c) => c.dealNumber)).toEqual([1, 2, 2, 3])
      expect(view.bidding.value.get('viv')).toMatchObject({ coinches: 0 })
    })
  })

  it('passes on the analyses and who may add one', () => {
    const byDeal = ref(new Map([[1, []]]))
    const keeper = { code: 'KDVA', has: () => false, keep: async () => {} }
    const view = useGameView(() => source([]), { byDeal, keeper: computed(() => keeper) })
    expect(view.analyses.byDeal.value.has(1)).toBe(true)
    expect(view.analyses.keeper.value).toBe(keeper)
  })
})

describe('the source of the game in progress', () => {
  const session = {
    events: deal(1, 'viv', 90, [90, 0]),
    seating: SEATING,
    game: { dealer: 'viv', target: 1500, blitz: true, scores: [90, 0] },
    myTeam: 1,
    playerId: 'benel',
  }

  it('is read from the session, seen from the player of this device', () => {
    expect(sessionSource(session as never)).toMatchObject({
      seating: SEATING,
      dealer: 'viv',
      target: 1500,
      blitz: true,
      us: 1,
      me: 'benel',
    })
  })

  it('falls back on the first seat and 1000 before the game document arrives', () => {
    const s = sessionSource({ ...session, game: null, playerId: null, myTeam: 0 } as never)
    expect(s).toMatchObject({ target: 1000, blitz: false, me: 'romain', us: 0 })
  })
})
