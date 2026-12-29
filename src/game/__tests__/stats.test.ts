import { describe, expect, it } from 'vitest'
import type { GameEvent } from '../events'
import { DEFAULT_SEATING } from '../players'
import {
  addTiming,
  cascade,
  average,
  thinkTimes,
  balance,
  deals,
  dealsPlayed,
  averageBid,
  biggestDeal,
  momentum,
  runningScores,
  scoredOnFall,
  tallies,
  teamTallies,
} from '../stats'

const ev = (type: string, extra: Record<string, unknown> = {}): GameEvent =>
  ({ type, seq: 0, at: 0, ...extra }) as GameEvent

/** Une donne complète : distribution, contrat, éventuelles coinches, décompte. */
function deal(opts: {
  n: number
  dealer?: string
  taker?: string
  value?: number
  status?: string
  scores?: [number, number]
  coinchers?: string[]
  capot?: boolean
  multiplier?: 1 | 2 | 4
  belote?: string | null
  forgotten?: string | null
  shameStar?: string | null
}): GameEvent[] {
  const out: GameEvent[] = [ev('deal_started', { dealNumber: opts.n, dealer: opts.dealer ?? 'benel' })]
  if (opts.taker) {
    out.push(
      ev('contract_set', {
        taker: opts.taker,
        value: opts.value ?? 90,
        trump: 'h',
        multiplier: opts.multiplier ?? 1,
        capot: opts.capot ?? false,
        generale: false,
      }),
    )
  }
  for (const c of opts.coinchers ?? []) out.push(ev('coinche', { player: c }))
  if (opts.status) {
    out.push(
      ev('deal_done', {
        dealNumber: opts.n,
        status: opts.status,
        cardPoints: [81, 81],
        compared: [81, 81],
        scores: opts.scores ?? [0, 0],
        beloteDeclaredBy: opts.belote ?? null,
        beloteForgottenBy: opts.forgotten ?? null,
        shameStar: opts.shameStar ?? null,
      }),
    )
  }
  return out
}

// Placement par défaut : romain(0) · benel(1) · viv(2) · roux(3)
// Équipe 0 = Romain + Viv, équipe 1 = Benel + Roux
const GAME: GameEvent[] = [
  ev('game_created'),
  ...deal({ n: 1, taker: 'viv', value: 90, status: 'made', scores: [90, 0], belote: 'viv' }),
  ...deal({ n: 2, taker: 'roux', value: 100, status: 'down', scores: [100, 0], coinchers: ['romain'] }),
  ...deal({ n: 3, taker: 'benel', value: 110, status: 'made', scores: [0, 110], forgotten: 'benel' }),
  ...deal({ n: 4, taker: 'viv', value: 120, status: 'made', scores: [120, 0], shameStar: 'viv' }),
]

describe('découpage en donnes', () => {
  it('reconstitue chaque donne depuis le journal', () => {
    const list = deals(GAME, DEFAULT_SEATING)
    expect(list).toHaveLength(4)
    expect(list[0]).toMatchObject({ dealNumber: 1, taker: 'viv', value: 90, status: 'made' })
    expect(list[1].coinchers).toEqual(['romain'])
  })

  it('compte la donne en cours, encore sans résultat', () => {
    const list = deals([...GAME, ...deal({ n: 5, taker: 'romain' })], DEFAULT_SEATING)
    expect(list).toHaveLength(5)
    expect(list[4].status).toBeNull()
    expect(dealsPlayed(list)).toBe(4)
  })
})

describe('courbe de score', () => {
  it('cumule donne après donne, en partant de zéro', () => {
    const points = runningScores(deals(GAME, DEFAULT_SEATING))
    expect(points[0]).toEqual({ deal: 0, scores: [0, 0], fell: false })
    expect(points[points.length - 1].scores).toEqual([310, 110])
    // Deal 2: Roux fell, his 100 went to the defence.
    expect(points.map((p) => p.fell)).toEqual([false, false, true, false, false])
  })

  it('ignore la donne en cours', () => {
    const withBelote = runningScores(deals([...GAME, ...deal({ n: 5, taker: 'romain' })], DEFAULT_SEATING))
    expect(withBelote[withBelote.length - 1].scores).toEqual([310, 110])
  })
})

describe('momentum', () => {
  it('donne une barre par donne, du côté de celui qui a marqué', () => {
    const barItems = momentum(deals(GAME, DEFAULT_SEATING))
    expect(barItems).toEqual([
      { deal: 1, team: 0, points: 90, fell: false },
      { deal: 2, team: 0, points: 100, fell: true },
      { deal: 3, team: 1, points: 110, fell: false },
      { deal: 4, team: 0, points: 120, fell: false },
    ])
  })
})

describe('compte par joueur', () => {
  const t = tallies(deals(GAME, DEFAULT_SEATING), DEFAULT_SEATING)

  it("sépare ce qu'un joueur rapporte de ce qu'il offre", () => {
    const viv = t.get('viv')!
    expect(viv).toMatchObject({ takes: 2, made: 2, downs: 0, scoredPoints: 210, conceded: 0 })
    expect(balance(viv)).toBe(210)

    // Roux a pris à 100 et chuté : les 100 sont allés à l'adversaire
    const roux = t.get('roux')!
    expect(roux).toMatchObject({ takes: 1, made: 0, downs: 1, scoredPoints: 0, conceded: 100 })
    expect(balance(roux)).toBe(-100)
  })

  it('moyenne les enchères de ses seules prises', () => {
    expect(averageBid(t.get('viv')!)).toBe(105)
    expect(averageBid(t.get('benel')!)).toBe(110)
    expect(averageBid(t.get('romain')!)).toBeNull()
  })

  it('relève les belotes et les étoiles', () => {
    expect(t.get('viv')!.belotesDeclared).toBe(1)
    expect(t.get('benel')!.belotesForgotten).toBe(1)
    expect(t.get('viv')!.shameStars).toBe(1)
  })

  it('ne compte rien pour la donne en cours', () => {
    const withBelote = tallies(
      deals([...GAME, ...deal({ n: 5, taker: 'romain', value: 160 })], DEFAULT_SEATING),
      DEFAULT_SEATING,
    )
    expect(withBelote.get('romain')!.takes).toBe(0)
  })
})

describe('the average bid, capots and générales aside', () => {
  // Romain takes 100 then a capot, his partner Viv 120, then a générale (worth more than 170).
  const events = [
    ...deal({ n: 1, taker: 'romain', value: 100, status: 'made', scores: [100, 0] }),
    ...deal({ n: 2, taker: 'romain', value: 250, capot: true, status: 'capot', scores: [250, 0] }),
    ...deal({ n: 3, taker: 'viv', value: 120, status: 'made', scores: [120, 0] }),
    ...deal({ n: 4, taker: 'viv', value: 500, status: 'down', scores: [0, 500] }),
  ]
  const list = deals(events, DEFAULT_SEATING)
  const t = tallies(list, DEFAULT_SEATING)

  it('100 and a capot average 100 for the player', () => {
    expect(averageBid(t.get('romain')!)).toBe(100)
    expect(averageBid(t.get('viv')!)).toBe(120)
  })

  it('still counts the capot among his takes', () => {
    expect(t.get('romain')).toMatchObject({ takes: 2, made: 2 })
  })

  it("keeps the team's average between those of its two players", () => {
    expect(teamTallies(list, DEFAULT_SEATING)[0].averageBid).toBe(110)
  })

  it('is null for a player who only took a capot', () => {
    const onlyCapot = deals(
      deal({ n: 1, taker: 'benel', value: 250, capot: true, status: 'capot', scores: [0, 250] }),
      DEFAULT_SEATING,
    )
    expect(averageBid(tallies(onlyCapot, DEFAULT_SEATING).get('benel')!)).toBeNull()
    expect(teamTallies(onlyCapot, DEFAULT_SEATING)[1].averageBid).toBeNull()
  })
})

describe('points scored on a fall', () => {
  // Deal 2: Roux fell, his 100 went to Romain and Viv. Deal 5, the last one: Viv fell.
  const events = [...GAME, ...deal({ n: 5, taker: 'viv', value: 90, status: 'down', scores: [0, 90] })]
  const points = runningScores(deals(events, DEFAULT_SEATING))

  it('marks the point of the team that scored in defence, and not the other one', () => {
    expect(scoredOnFall(points, 2, 0)).toBe(true)
    expect(scoredOnFall(points, 2, 1)).toBe(false)
    expect(scoredOnFall(points, 1, 0)).toBe(false)
  })

  it('marks the last deal like any other, and never the start', () => {
    expect(scoredOnFall(points, points.length - 1, 1)).toBe(true)
    expect(scoredOnFall(points, points.length - 1, 0)).toBe(false)
    expect(scoredOnFall(points, 0, 0)).toBe(false)
  })
})

describe('the biggest deal', () => {
  it('names the team that scored: the defence when the taker fell', () => {
    const list = deals(
      [
        ...deal({ n: 1, taker: 'viv', value: 90, status: 'made', scores: [90, 0] }),
        ...deal({ n: 2, taker: 'roux', value: 100, multiplier: 4, status: 'down', scores: [400, 0] }),
      ],
      DEFAULT_SEATING,
    )
    expect(biggestDeal(list)).toEqual({
      dealNumber: 2,
      points: 400,
      team: 0,
      taker: 'roux',
      multiplier: 4,
      fell: true,
    })
  })

  it("names the taker's team when the contract was made", () => {
    const list = deals(
      deal({ n: 1, taker: 'benel', value: 110, multiplier: 2, status: 'made', scores: [0, 220] }),
      DEFAULT_SEATING,
    )
    expect(biggestDeal(list)).toMatchObject({ team: 1, taker: 'benel', multiplier: 2, fell: false })
  })

  it('keeps the first of two equal deals, and ignores the deal in progress', () => {
    const list = deals(
      [
        ...deal({ n: 1, taker: 'viv', value: 90, status: 'made', scores: [90, 0] }),
        ...deal({ n: 2, taker: 'benel', value: 90, status: 'made', scores: [0, 90] }),
        ...deal({ n: 3, taker: 'romain', value: 160 }),
      ],
      DEFAULT_SEATING,
    )
    expect(biggestDeal(list)?.dealNumber).toBe(1)
    expect(biggestDeal(deals(deal({ n: 1, taker: 'romain', value: 160 }), DEFAULT_SEATING))).toBeNull()
  })
})

describe('momentum en cascade', () => {
  it('chaque barre part de la fin de la précédente', () => {
    const c = cascade(
      [
        { deal: 1, team: 0, points: 90, fell: false },
        { deal: 2, team: 1, points: 160, fell: true },
        { deal: 4, team: 0, points: 100, fell: false },
      ],
      0,
    )
    expect(c.map((b) => [b.before, b.after])).toEqual([
      [0, 90],
      [90, -70],
      [-70, 30],
    ])
    expect(c.map((b) => b.us)).toEqual([true, false, true])
    expect(c.map((b) => b.fell)).toEqual([false, true, false])
  })

  it("se lit depuis l'autre camp en miroir", () => {
    const c = cascade([{ deal: 1, team: 0, points: 90, fell: false }], 1)
    expect(c[0]).toMatchObject({ before: 0, after: -90, us: false })
  })
})

describe('temps de réflexion', () => {
  const evs = [
    ev('bid', { player: 'viv', round: 1, entry: { kind: 'pass', player: 'viv' }, thinkMs: 4000 }),
    ev('bid', { player: 'roux', round: 1, entry: { kind: 'pass', player: 'roux' } }), // pas mesuré
    ev('coinche', { player: 'benel', thinkMs: 900 }), // hors tour : ignoré
    ev('card_played', { player: 'viv', card: 'As', trickNumber: 1, position: 0, thinkMs: 1000 }),
    ev('card_played', { player: 'viv', card: 'Ks', trickNumber: 2, position: 0, thinkMs: 3000 }),
  ]

  it('ne compte que les temps mesurés, annonces et cartes à part', () => {
    const r = thinkTimes(evs)
    expect(r.get('viv')).toEqual({
      bids: { total: 4000, n: 1, max: 4000 },
      cards: { total: 4000, n: 2, max: 3000 },
    })
    expect(r.has('roux')).toBe(false)
    expect(r.has('benel')).toBe(false)
    expect(average(r.get('viv')!.cards)).toBe(2000)
  })

  it('leaves out the pass that lets a coinche play: the bidding was closed', () => {
    const r = thinkTimes([
      ev('deal_started', { dealNumber: 1, dealer: 'roux' }),
      ev('bid', {
        player: 'viv',
        round: 1,
        entry: { kind: 'contract', player: 'viv', value: 80, suit: 's' },
        thinkMs: 4000,
      }),
      ev('coinche', { player: 'benel' }),
      ev('bid', { player: 'viv', round: 1, entry: { kind: 'pass', player: 'viv' }, thinkMs: 600 }),
      ev('bid', { player: 'romain', round: 1, entry: { kind: 'pass', player: 'romain' }, thinkMs: 700 }),
      ev('card_played', { player: 'romain', card: 'As', trickNumber: 1, position: 0, thinkMs: 1000 }),
      ev('deal_started', { dealNumber: 2, dealer: 'romain' }),
      ev('bid', { player: 'romain', round: 1, entry: { kind: 'pass', player: 'romain' }, thinkMs: 900 }),
    ])
    expect(r.get('viv')!.bids).toEqual({ total: 4000, n: 1, max: 4000 })
    expect(r.get('romain')).toEqual({
      bids: { total: 900, n: 1, max: 900 },
      cards: { total: 1000, n: 1, max: 1000 },
    })
  })

  it("s'additionne d'une partie à l'autre", () => {
    const c = addTiming({ total: 4000, n: 2, max: 3000 }, { total: 500, n: 1, max: 500 })
    expect(c).toEqual({ total: 4500, n: 3, max: 3000 })
    expect(average({ total: 0, n: 0, max: 0 })).toBeNull()
  })
})
