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
  scores: [0, 0],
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
    const scores = ref<[number, number]>([90, 0])
    const view = useGameView(() => source(events.value, { scores: scores.value }), noAnalyses())
    const first = view.dealSummaries.value
    scores.value = [90, 10]
    await nextTick()
    expect(view.scores.value).toEqual([90, 10])
    expect(view.dealSummaries.value).toBe(first)
  })

  it('passes on the analyses and who may add one', () => {
    const byDeal = ref(new Map([[1, []]]))
    const view = useGameView(() => source([]), {
      byDeal,
      canAnalyze: computed(() => true),
      store: async () => {},
    })
    expect(view.analyses.byDeal.value.has(1)).toBe(true)
    expect(view.analyses.canAnalyze.value).toBe(true)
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
      scores: [90, 0],
      us: 1,
      me: 'benel',
    })
  })

  it('falls back on the first seat, 1000 and no scores before the game document arrives', () => {
    const s = sessionSource({ ...session, game: null, playerId: null, myTeam: 0 } as never)
    expect(s).toMatchObject({ target: 1000, blitz: false, scores: [0, 0], me: 'romain', us: 0 })
  })
})
