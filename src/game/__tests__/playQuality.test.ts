import { describe, expect, it } from 'vitest'
import type { JudgedCard, Quality } from '../cardAnalysis'
import { accuracy, addTallies, judgedCards, summarizeGame, tallyDeal, tallyGame } from '../playQuality'
import { playerKey } from '../statsGlobal'

const card = (player: string, quality: Quality, oddsLoss = 0): JudgedCard => ({
  trick: 1,
  player,
  card: 'As',
  quality,
  oddsLoss,
  pointsLoss: 0,
  bestOption: null,
  oddsAfter: 50,
  options: [],
})

describe('the quality of play of one game', () => {
  it('counts each judged card per player and leaves the forced ones out', () => {
    const t = tallyGame([
      [card('viv', 'best'), card('viv', 'forced'), card('roux', 'blunder', 40)],
      [card('viv', 'mistake', 15.25), card('roux', 'good', 1)],
    ])
    expect(t.viv).toEqual({ best: 1, good: 0, inaccuracy: 0, mistake: 1, blunder: 0, oddsLost: 15.3 })
    expect(t.roux).toMatchObject({ good: 1, blunder: 1, oddsLost: 41 })
    expect(judgedCards(t.viv)).toBe(2)
    expect(accuracy(t.viv)).toBe(50)
  })

  it('has no accuracy without a judged card', () => {
    expect(accuracy({ best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, oddsLost: 0 })).toBeNull()
  })
})

describe('the quality of play over many games', () => {
  it('adds the games up per player, the bots of one level as one player', () => {
    const one = tallyGame([[card('viv', 'best'), card('bot-basic-1', 'good', 2)]])
    const two = tallyGame([[card('viv', 'blunder', 50), card('bot-basic-3', 'inaccuracy', 6)]])
    const sum = addTallies([one, two], playerKey)
    expect(sum.get('viv')).toMatchObject({ best: 1, blunder: 1, oddsLost: 50 })
    expect([...sum.keys()]).toHaveLength(2)
    expect(judgedCards(sum.get(playerKey('bot-basic-1'))!)).toBe(2)
  })
})

describe('the quality of play of one deal', () => {
  /** A judged card and the odds of the contract after each permitted card, the best one first. */
  const decision = (player: string, quality: Quality, oddsLoss: number, odds: number[]): JudgedCard => ({
    ...card(player, quality, oddsLoss),
    options: odds.map((o) => ({ card: 'As', odds: o, points: 80 })),
  })
  const deal = [
    // The taker wants high odds: 60 at best, 40 played.
    decision('viv', 'mistake', 20, [60, 50, 40]),
    // Every card gives the same odds: the contract does not depend on it.
    decision('viv', 'best', 0, [55, 55]),
    decision('viv', 'forced', 0, []),
    // The defence wants low odds: 30 at best, and it was played.
    decision('roux', 'best', 0, [30, 40, 80, 90]),
    decision('roux', 'inaccuracy', 0, [100, 100, 100]),
  ]

  it('counts the judged cards, those at stake, and what they lost', () => {
    const t = tallyDeal(deal)
    expect(t.viv).toEqual({
      best: 1,
      good: 0,
      inaccuracy: 0,
      mistake: 1,
      blunder: 0,
      judged: 2,
      atStake: 1,
      oddsLost: 20,
      lostAtStake: 20,
      // A card at random loses 0, 10 or 20 on the first decision, nothing on the second.
      lostAtRandom: 10,
    })
    expect(t.roux).toMatchObject({ judged: 2, atStake: 1, oddsLost: 0, lostAtStake: 0 })
    // 0, 10, 50 or 60 above the lowest odds.
    expect(t.roux.lostAtRandom).toBe(30)
  })

  it('leaves out a player whose cards were all forced', () => {
    expect(tallyDeal([decision('viv', 'forced', 0, [])])).toEqual({})
  })

  it('adds up to the same figures as the game', () => {
    const second = [decision('viv', 'good', 2.5, [50, 47.5]), decision('roux', 'blunder', 35, [20, 55])]
    const game = tallyGame([deal, second])
    const [one, two] = [tallyDeal(deal), tallyDeal(second)]
    for (const p of ['viv', 'roux']) {
      expect(one[p].oddsLost + two[p].oddsLost).toBe(game[p].oddsLost)
      expect(one[p].judged + two[p].judged).toBe(judgedCards(game[p]))
      expect(one[p].mistake + two[p].mistake).toBe(game[p].mistake)
    }
  })

  describe('and the summary of a game', () => {
    const analyses = new Map([
      [1, deal],
      [3, [decision('viv', 'good', 2.5, [50, 47.5])]],
      // Kept for a deal that is not to be counted: left out.
      [9, deal],
    ])

    it('holds the figures of the game and of each of its deals', () => {
      const s = summarizeGame([1, 3], analyses)!
      expect(s.deals).toBe(2)
      expect(s.players).toEqual(tallyGame([deal, analyses.get(3)!]))
      expect(s.byDeal).toEqual([
        { deal: 1, players: tallyDeal(deal) },
        { deal: 3, players: tallyDeal(analyses.get(3)!) },
      ])
    })

    it('waits for the last deal', () => {
      expect(summarizeGame([1, 2, 3], analyses)).toBeNull()
    })

    it('is empty for a game without a deal to analyse', () => {
      expect(summarizeGame([], analyses)).toEqual({ players: {}, deals: 0, byDeal: [] })
    })
  })
})
