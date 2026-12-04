import { describe, expect, it } from 'vitest'
import { currentBidder, outcome } from '../../game/bidding'
import { currentPlayer, isDealOver, playableFor } from '../../game/play'
import { biddingFromEvents, playFromEvents } from '../../game/replay'
import {
  currentPlayer as encCurrentPlayer,
  isDealOver as encDealOver,
  newDeal,
  applyPlayed,
} from '../../enculette/engine'
import { ENCULETTE_MOMENTS, MOMENTS } from '../address'
import { TRANSITIONS, coincheScene, enculetteScene, enculetteTransition, transitionScenes } from '../scenes'

const replayed = (moment: (typeof MOMENTS)[number]) => {
  const s = coincheScene(moment)
  const bidding = biddingFromEvents(s.events, s.game.dealer, s.game.seating!)
  const play = playFromEvents(s.events, s.game.dealer, s.game.seating!)
  return { s, bidding, play }
}

describe('coinche scenes', () => {
  it('seat four players, me among them, in every moment', () => {
    for (const m of MOMENTS) {
      const s = coincheScene(m)
      expect(Object.keys(s.game.seats)).toHaveLength(4)
      expect(s.game.seating).toContain(s.playerId)
      expect(s.game.seats[s.playerId]).toBeDefined()
    }
  })

  it('shows the lobby before the first deal', () => {
    const { s } = replayed('lobby')
    expect(s.game.phase).toBe('lobby')
    expect(s.game.dealNumber).toBe(0)
    expect(s.hand).toEqual([])
  })

  it('waits for my bid during the bidding', () => {
    const { s, bidding } = replayed('bidding')
    expect(s.game.phase).toBe('bidding')
    expect(currentBidder(bidding)).toBe(s.playerId)
    expect(s.hand).toHaveLength(8)
  })

  it('waits for my answer to a coinche on my contract', () => {
    const { s, bidding } = replayed('coinche')
    expect(s.game.phase).toBe('bidding')
    expect(bidding.entries.some((e) => e.kind === 'coinche')).toBe(true)
    expect(currentBidder(bidding)).toBe(s.playerId)
  })

  it('leaves a trick half laid, my turn to play a card from my hand', () => {
    const { s, play } = replayed('play')
    expect(s.game.phase).toBe('playing')
    expect(play!.completed.length).toBeGreaterThan(0)
    expect(play!.current).toHaveLength(2)
    expect(currentPlayer(play!)).toBe(s.playerId)
    expect(playableFor(play!, s.playerId, s.hand).length).toBeGreaterThan(0)
    const played = [...play!.completed.flatMap((t) => t.plays), ...play!.current].map((p) => p.card)
    expect(s.hand.some((c) => played.includes(c))).toBe(false)
    expect(s.hand.length + play!.completed.length).toBe(8)
  })

  it('ends the deal with its count, added to the score', () => {
    const { s, play } = replayed('deal-end')
    expect(s.game.phase).toBe('scoring')
    expect(isDealOver(play!)).toBe(true)
    const done = s.events.at(-1)!
    expect(done.type).toBe('deal_done')
    if (done.type !== 'deal_done') return
    const before = replayed('play').s.game.scores
    expect(s.game.scores).toEqual([before[0] + done.scores[0], before[1] + done.scores[1]])
  })

  it('ends the game past its target, my team winning', () => {
    const { s, bidding } = replayed('game-end')
    expect(s.game.phase).toBe('finished')
    expect(outcome(bidding).status).toBe('contract')
    const over = s.events.at(-1)!
    expect(over.type).toBe('game_over')
    if (over.type !== 'game_over') return
    expect(over.scores).toEqual(s.game.scores)
    expect(Math.max(...over.scores)).toBeGreaterThan(s.game.target!)
    expect(over.winner).toBe(0)
  })

  it('numbers the journal in order', () => {
    for (const m of MOMENTS) {
      const s = coincheScene(m)
      expect(s.events.map((e) => e.seq)).toEqual(s.events.map((_, i) => i + 1))
      expect(s.game.eventSeq).toBe(s.events.length)
    }
  })
})

describe('enculette scenes', () => {
  const dealOf = (moment: (typeof ENCULETTE_MOMENTS)[number]) => {
    const s = enculetteScene(moment)
    const deal = s.game.plays.reduce(
      (d, p) => applyPlayed(d, p.player, p.card),
      newDeal(s.game.seating!, s.game.dealer!),
    )
    return { s, deal }
  }

  it('seats three players, me among them', () => {
    for (const m of ENCULETTE_MOMENTS) {
      const s = enculetteScene(m)
      expect(s.game.seating).toHaveLength(3)
      expect(s.game.seating).toContain(s.playerId)
    }
  })

  it('shows the lobby before the first deal', () => {
    const s = enculetteScene('lobby')
    expect(s.game.phase).toBe('lobby')
    expect(s.game.dealNumber).toBe(0)
  })

  it('leaves a trick half laid, my turn to play', () => {
    const { s, deal } = dealOf('play')
    expect(s.game.phase).toBe('playing')
    expect(deal.current.length).toBeGreaterThan(0)
    expect(encCurrentPlayer(deal)).toBe(s.playerId)
    expect(s.hand.length + deal.completed.length).toBe(8)
  })

  it('ends the deal and then the game on the score sheet', () => {
    const end = dealOf('deal-end')
    expect(end.s.game.phase).toBe('scoring')
    expect(encDealOver(end.deal)).toBe(true)
    expect(end.s.game.history.at(-1)!.dealNumber).toBe(end.s.game.dealNumber)
    const over = enculetteScene('game-end')
    expect(over.game.phase).toBe('finished')
    expect(Math.max(...Object.values(over.game.totals))).toBeGreaterThan(over.game.target)
    expect(over.game.winners.length).toBeGreaterThan(0)
  })
})

describe('transitions', () => {
  const state = (s: ReturnType<typeof coincheScene>) => ({
    bidding: biddingFromEvents(s.events, s.game.dealer, s.game.seating!),
    play: playFromEvents(s.events, s.game.dealer, s.game.seating!),
  })

  it('plays one more card, mine', () => {
    const [a, b] = transitionScenes('next-card')
    const [pa, pb] = [state(a).play!, state(b).play!]
    const laid = (p: typeof pa) => p.completed.length * 4 + p.current.length
    expect(laid(pb)).toBe(laid(pa) + 1)
    expect(b.hand).toHaveLength(a.hand.length - 1)
  })

  it('coinches my contract, then surcoinches it', () => {
    const [before, coinched] = transitionScenes('coinche')
    expect(state(before).bidding.entries.some((e) => e.kind === 'coinche')).toBe(false)
    expect(state(coinched).bidding.entries.some((e) => e.kind === 'coinche')).toBe(true)
    const [, sur] = transitionScenes('surcoinche')
    const result = outcome(state(sur).bidding)
    expect(result.status === 'contract' && result.multiplier).toBe(4)
    expect(sur.game.phase).toBe('playing')
  })

  it('plays the last card and counts the deal', () => {
    const [a, b] = transitionScenes('deal-end')
    expect(a.game.phase).toBe('playing')
    expect(isDealOver(state(a).play!)).toBe(false)
    expect(b.game.phase).toBe('scoring')
    expect(b.events.some((e) => e.type === 'deal_done')).toBe(true)
  })

  it('deals the next deal, the scores of the last one kept', () => {
    const [a, b] = transitionScenes('next-deal')
    expect(b.game.dealNumber).toBe(a.game.dealNumber + 1)
    expect(b.game.scores).toEqual(a.game.scores)
    expect(b.game.phase).toBe('bidding')
    expect(currentBidder(state(b).bidding)).not.toBeNull()
  })

  it('plays the last card of a contract too high for my cards: it falls', () => {
    const [a, b] = transitionScenes('fall')
    expect(a.game.phase).toBe('playing')
    const done = b.events.find((e) => e.type === 'deal_done')
    expect(done?.type === 'deal_done' && done.status).toBe('down')
    expect(done?.type === 'deal_done' && done.scores[0]).toBe(0)
  })

  it('plays the last card of the last deal: the game is over, my team winning', () => {
    const [a, b] = transitionScenes('game-end')
    expect(a.game.phase).toBe('playing')
    expect(b.game.phase).toBe('finished')
    const over = b.events.find((e) => e.type === 'game_over')
    expect(over?.type === 'game_over' && over.winner).toBe(0)
  })

  it('closes a trick, taken by my partner, which goes onto our pile', () => {
    const [a, b] = transitionScenes('gather')
    const [pa, pb] = [state(a).play!, state(b).play!]
    expect(pa.current).toHaveLength(3)
    expect(pb.completed).toHaveLength(pa.completed.length + 1)
    expect(pb.current).toHaveLength(0)
    expect(pb.completed.at(-1)!.winner).toBe('viv')
    expect(pa.completed[0].winner).toBe('romain')
  })

  it('builds every transition through the engine', () => {
    for (const t of TRANSITIONS) expect(() => transitionScenes(t)).not.toThrow()
  })
})

describe('enculette transitions', () => {
  it('plays the last card of the last deal: the game is over, its winners named', () => {
    const [a, b] = enculetteTransition('game-end')
    expect(a.game.phase).toBe('playing')
    expect(a.game.history).toHaveLength(b.game.history.length - 1)
    expect(b.game.phase).toBe('finished')
    expect(b.game.winners.length).toBeGreaterThan(0)
  })
})

describe('the piles of tricks, in the scenes', () => {
  it('stops the play after the tricks asked, at the start of the next one', () => {
    for (const tricks of [0, 1, 4, 7]) {
      const s = coincheScene('play', { tricks })
      const play = playFromEvents(s.events, s.game.dealer, s.game.seating!)
      expect(play!.completed).toHaveLength(tricks)
      expect(play!.current).toHaveLength(0)
      expect(s.hand).toHaveLength(8 - tricks)
    }
  })

  it("sees the table from another seat, with that player's hand", () => {
    const s = coincheScene('play', { viewer: 'viv' })
    const play = playFromEvents(s.events, s.game.dealer, s.game.seating!)
    expect(s.playerId).toBe('viv')
    const played = [...play!.completed.flatMap((t) => t.plays), ...play!.current]
      .filter((p) => p.player === 'viv')
      .map((p) => p.card)
    expect(s.hand).toHaveLength(8 - played.length)
    expect(s.hand.some((c) => played.includes(c))).toBe(false)
    expect(coincheScene('bidding', { viewer: 'benel' }).hand).toHaveLength(8)
  })

  it('stops the enculette after the tricks asked', () => {
    for (const tricks of [0, 3, 7]) {
      const s = enculetteScene('play', { tricks })
      const deal = s.game.plays.reduce(
        (d, p) => applyPlayed(d, p.player, p.card),
        newDeal(s.game.seating!, s.game.dealer!),
      )
      expect(deal.completed).toHaveLength(tricks)
      expect(deal.current).toHaveLength(0)
      expect(s.hand).toHaveLength(8 - tricks)
    }
  })
})
