import { describe, expect, it } from 'vitest'
import type { JudgedCard, Quality } from '../cardAnalysis'
import { accuracy, addTallies, judgedCards, tallyGame } from '../playQuality'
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
