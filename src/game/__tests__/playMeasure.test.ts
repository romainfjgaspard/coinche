import { describe, expect, it } from 'vitest'
import { random } from '../cardAnalysis'
import {
  type DealQuality,
  type DealSummary,
  type PlayMeasure,
  STAKE_CARDS_MIN,
  measurePlay,
  rankPlay,
  stakeLoss,
} from '../playQuality'
import { playerKey } from '../statsGlobal'

/** The figures of one deal from the odds lost on each card at stake, and the cards without stake. */
function dealOf(losses: number[], noStake = 0, atRandom = 10): DealQuality {
  const count = (from: number, to: number) => losses.filter((l) => l >= from && l < to).length
  const lost = losses.reduce((a, b) => a + b, 0)
  return {
    best: count(0, 0.001) + noStake,
    good: count(0.001, 5),
    inaccuracy: count(5, 12),
    mistake: count(12, 30),
    blunder: count(30, Infinity),
    judged: losses.length + noStake,
    atStake: losses.length,
    oddsLost: lost,
    lostAtStake: lost,
    lostAtRandom: atRandom * losses.length,
  }
}

/**
 * The deals of a player who loses `mean` points of odds per card at stake on average: most
 * cards lose nothing, a few lose a lot, and a deal holds two to seven cards at stake. The
 * cards of a deal go together: three deals in ten are hard, and cost seven times the others.
 */
function playOf(seed: number, deals: number, mean: number): DealQuality[] {
  const next = random(seed)
  return Array.from({ length: deals }, () => {
    const cards = 2 + Math.floor(next() * 6)
    const hardness = (next() < 0.3 ? 2.8 : 0.4) / (0.3 * 2.8 + 0.7 * 0.4)
    const losses = Array.from({ length: cards }, () =>
      next() < 0.6 ? 0 : Math.min(100, (-Math.log(1 - next()) * mean * hardness) / 0.4),
    )
    return dealOf(losses, Math.floor(next() * 5))
  })
}

/** One game where each player has the given deals, deal by deal. */
const gameOf = (players: Record<string, DealQuality[]>): DealSummary[] =>
  Array.from({ length: Math.max(...Object.values(players).map((d) => d.length)) }, (_, i) => ({
    deal: i + 1,
    players: Object.fromEntries(
      Object.entries(players).flatMap(([p, deals]) => (deals[i] ? [[p, deals[i]]] : [])),
    ),
  }))

const measureOf = (players: Record<string, DealQuality[]>): Map<string, PlayMeasure> =>
  new Map(measurePlay([gameOf(players)]).map((m) => [m.player, m]))

describe('the odds lost per card at stake', () => {
  it('divides the sum of the losses by the sum of the cards at stake', () => {
    const m = measureOf({ viv: [dealOf([20, 0, 0], 4), dealOf([10], 1)] }).get('viv')!
    expect(m.loss).toBe(30 / 4)
    expect(m).toMatchObject({ deals: 2, judged: 9, atStake: 4, noStake: 5 })
    // Not the mean of the deals' own means, which would be (20 / 3 + 10) / 2.
    expect(m.loss).not.toBeCloseTo((20 / 3 + 10) / 2)
  })

  it('leaves the cards without stake out: a player is not better for having had more of them', () => {
    const few = measureOf({ viv: [dealOf([20, 0], 0), dealOf([10, 0], 0)] }).get('viv')!
    const many = measureOf({ viv: [dealOf([20, 0], 9), dealOf([10, 0], 9)] }).get('viv')!
    expect(many.loss).toBe(few.loss)
    expect(many.noStake).toBe(18)
    // Their accuracy, which counts every judged card, does reward them.
    expect(many.accuracy!).toBeGreaterThan(few.accuracy!)
  })

  it('has no value without a card at stake', () => {
    const m = measureOf({ viv: [dealOf([], 3), dealOf([], 2)] }).get('viv')!
    expect(m).toMatchObject({ loss: null, band: null, avoided: null, atStake: 0, noStake: 5 })
  })

  it('gives the same value to players with the same cards', () => {
    const cards = playOf(3, 40, 3)
    const m = measureOf({ viv: cards, roux: cards.map((d) => ({ ...d })) })
    expect(m.get('viv')!.loss).not.toBeNull()
    expect({ ...m.get('roux')!, player: 'viv' }).toEqual(m.get('viv'))
  })

  it('adds up the games, and counts the bots of one level in a deal as one player', () => {
    const one = gameOf({
      viv: [dealOf([10, 0])],
      'bot-basic-1': [dealOf([4])],
      'bot-basic-3': [dealOf([8, 0])],
    })
    const two = gameOf({ viv: [dealOf([0, 0])], 'bot-basic-2': [dealOf([0])] })
    const m = new Map(measurePlay([one, two], playerKey).map((x) => [x.player, x]))
    expect([...m.keys()]).toHaveLength(2)
    expect(m.get('viv')).toMatchObject({ deals: 2, atStake: 4, loss: 2.5 })
    // Two deals, not three: the two bots of the first deal are one unit.
    expect(m.get(playerKey('bot-basic-1'))).toMatchObject({ deals: 2, atStake: 4, loss: 3 })
  })

  describe('its band', () => {
    it('is the estimate more or less 1.28 standard error, the deal for unit', () => {
      // Two deals of two cards: 10 and 0 lost per card, 5 on average. The residuals are +10 and −10.
      const { loss, se, band } = stakeLoss([dealOf([10, 10]), dealOf([0, 0])])
      expect(loss).toBe(5)
      expect(se).toBeCloseTo(Math.sqrt((2 / 1) * (10 ** 2 + 10 ** 2)) / 4)
      expect(band!.high).toBeCloseTo(5 + 1.28 * se!)
      expect(band!.low).toBe(0)
    })

    it('never goes below zero: a loss cannot be negative', () => {
      expect(stakeLoss([dealOf([30]), dealOf([0]), dealOf([0])]).band!.low).toBe(0)
    })

    it('needs two deals', () => {
      expect(stakeLoss([dealOf([10, 0, 5])])).toMatchObject({ loss: 5, se: null, band: null })
    })

    it('narrows as the deals add up', () => {
      const width = (deals: number) => {
        const { band } = stakeLoss(playOf(11, deals, 4))
        return band!.high - band!.low
      }
      expect(width(400)).toBeLessThan(width(100) * 0.6)
    })

    it('matches a resampling of the deals', () => {
      const deals = playOf(5, 150, 4)
      const { band } = stakeLoss(deals)
      const next = random(2026)
      const resampled = Array.from({ length: 4000 }, () => {
        const drawn = deals.map(() => deals[Math.floor(next() * deals.length)])
        return stakeLoss(drawn).loss!
      }).sort((a, b) => a - b)
      const [low, high] = [resampled[400], resampled[3600]]
      const half = (band!.high - band!.low) / 2
      expect(Math.abs(band!.low - low)).toBeLessThan(0.15 * half)
      expect(Math.abs(band!.high - high)).toBeLessThan(0.15 * half)
    })

    it('is the same at each reading: nothing is drawn', () => {
      const deals = playOf(8, 60, 3)
      expect(stakeLoss(deals)).toEqual(stakeLoss([...deals]))
    })
  })

  describe('the share of the avoidable loss avoided', () => {
    it('is one minus the loss over that of a card at random on the same decisions', () => {
      // 4 cards at stake where a card at random loses 10: 40 to avoid, 10 lost.
      expect(measureOf({ viv: [dealOf([10, 0]), dealOf([0, 0])] }).get('viv')!.avoided).toBe(0.75)
    })

    it('is zero for whoever loses what a card at random loses, whatever the decisions were worth', () => {
      const easy = measureOf({ viv: [dealOf([4, 4], 0, 4), dealOf([4], 0, 4)] }).get('viv')!
      const hard = measureOf({ viv: [dealOf([25, 25], 0, 25), dealOf([25], 0, 25)] }).get('viv')!
      expect(easy.avoided).toBe(0)
      expect(hard.avoided).toBe(0)
      expect(hard.loss!).toBeGreaterThan(easy.loss!)
    })
  })
})

describe('the rank of the players', () => {
  const standings = (players: Record<string, DealQuality[]>) =>
    Object.fromEntries(rankPlay(measurePlay([gameOf(players)])).map((r) => [r.player, r.standing]))

  it('never ranks four players who play the same cards', () => {
    const cards = playOf(4, 60, 3)
    const rows = rankPlay(measurePlay([gameOf({ benel: cards, romain: cards, roux: cards, viv: cards })]))
    expect(rows.map((r) => r.standing)).toEqual(Array(4).fill({ kind: 'level', group: 1 }))
  })

  it('seldom tells apart four players of the same strength', () => {
    let first = 0
    let anyone = 0
    const runs = 300
    for (let run = 0; run < runs; run++) {
      const rows = rankPlay(
        measurePlay([
          gameOf({
            benel: playOf(run * 4 + 1, 124, 3),
            romain: playOf(run * 4 + 2, 124, 3),
            roux: playOf(run * 4 + 3, 124, 3),
            viv: playOf(run * 4 + 4, 124, 3),
          }),
        ]),
      )
      if (rows[0].standing.kind === 'ranked') first += 1
      if (rows.some((r) => r.standing.kind === 'ranked')) anyone += 1
    }
    expect(first / runs).toBeLessThan(0.05)
    expect(anyone / runs).toBeLessThan(0.1)
  })

  it('puts a player who lays cards at random alone, behind', () => {
    // A card at random loses 10 here: the three others avoid most of it.
    const s = standings({
      benel: playOf(21, 124, 3),
      romain: playOf(22, 124, 3),
      roux: playOf(23, 124, 10),
      viv: playOf(24, 124, 3),
    })
    expect(s.roux).toEqual({ kind: 'ranked', rank: 4 })
    for (const p of ['benel', 'romain', 'viv']) expect(s[p].kind).toBe('level')
  })

  it('sorts on the loss, the smallest first, whatever the accuracy says', () => {
    const rows = rankPlay(
      measurePlay([
        gameOf({
          // Fewer right cards, but small losses.
          viv: Array.from({ length: 60 }, () => dealOf([6, 6, 0])),
          // More right cards, and a blunder in each deal.
          roux: Array.from({ length: 60 }, () => dealOf([40, 0, 0, 0, 0, 0])),
        }),
      ]),
    )
    expect(rows.map((r) => r.player)).toEqual(['viv', 'roux'])
    expect(rows[1].accuracy!).toBeGreaterThan(rows[0].accuracy!)
    expect(rows.map((r) => r.standing)).toEqual([
      { kind: 'ranked', rank: 1 },
      { kind: 'ranked', rank: 2 },
    ])
  })

  /** A measure with a given band, wide enough in cards to be ranked. */
  const banded = (player: string, low: number, high: number, atStake = 500): PlayMeasure => ({
    ...measurePlay([gameOf({ [player]: [dealOf([0]), dealOf([0])] })])[0],
    atStake,
    loss: (low + high) / 2,
    se: (high - low) / 2.56,
    band: { low, high },
  })

  it('makes one group of the players whose bands overlap, one after the other', () => {
    // A and B overlap, B and C too, A and C do not: nothing tells the three apart for sure.
    const rows = rankPlay([
      banded('c', 3.4, 4.6),
      banded('a', 1, 2.5),
      banded('b', 2.4, 3.5),
      banded('d', 6, 7),
    ])
    expect(rows.map((r) => r.player)).toEqual(['a', 'b', 'c', 'd'])
    expect(rows.map((r) => r.standing)).toEqual([
      { kind: 'level', group: 1 },
      { kind: 'level', group: 1 },
      { kind: 'level', group: 1 },
      { kind: 'ranked', rank: 4 },
    ])
  })

  it('ranks a player whose band touches no other, and numbers the groups', () => {
    const rows = rankPlay([
      banded('a', 1, 2),
      banded('b', 3, 4),
      banded('c', 3.5, 4.5),
      banded('d', 6, 7),
      banded('e', 6.5, 8),
    ])
    expect(rows.map((r) => r.standing)).toEqual([
      { kind: 'ranked', rank: 1 },
      { kind: 'level', group: 1 },
      { kind: 'level', group: 1 },
      { kind: 'level', group: 2 },
      { kind: 'level', group: 2 },
    ])
  })

  it('holds together a wide band and the narrow ones it covers, even when they sit apart', () => {
    // B and C do not touch each other, but both lie inside the band of A.
    const rows = rankPlay([banded('a', 1, 9), banded('b', 5.2, 5.4), banded('c', 6, 6.2)])
    expect(rows.map((r) => r.standing.kind)).toEqual(['level', 'level', 'level'])
  })

  it('counts two bands that just touch as overlapping', () => {
    expect(rankPlay([banded('a', 1, 2), banded('b', 2, 3)]).map((r) => r.standing.kind)).toEqual([
      'level',
      'level',
    ])
  })

  it(`leaves out of the ranking a player under ${STAKE_CARDS_MIN} cards at stake, listed last`, () => {
    const rows = rankPlay([
      banded('few', 0.1, 0.2, STAKE_CARDS_MIN - 1),
      banded('a', 1, 2),
      banded('fewer', 0.1, 0.2, 12),
      banded('b', 5, 6, STAKE_CARDS_MIN),
    ])
    expect(rows.map((r) => [r.player, r.standing])).toEqual([
      ['a', { kind: 'ranked', rank: 1 }],
      ['b', { kind: 'ranked', rank: 2 }],
      ['few', { kind: 'short' }],
      ['fewer', { kind: 'short' }],
    ])
  })

  it('does not rank a player without a band', () => {
    const m = { ...banded('a', 1, 2), se: null, band: null }
    expect(rankPlay([m, banded('b', 5, 6)]).map((r) => [r.player, r.standing.kind])).toEqual([
      ['b', 'ranked'],
      ['a', 'short'],
    ])
  })
})
