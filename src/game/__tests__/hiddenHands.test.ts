/** Dealing the cards a player does not see between the three others: every layout that fits is as likely. */
import { describe, expect, it } from 'vitest'
import { impossibleCards, random } from '../cardAnalysis'
import { type Card, DECK, type Suit, suitOf } from '../cards'
import { type HiddenCards, layoutSampler, likelyLayouts } from '../hiddenHands'
import { DEFAULT_SEATING as SEATING, seatOf } from '../players'
import { reviewDeal } from '../review'
import { simulateDeals } from './simulatedDeals'

const free = (): Set<Card> => new Set()
const suit = (s: Suit): Set<Card> => new Set(DECK.filter((c) => suitOf(c) === s))

/** One position per card of the deals: what the player about to lay it does not see. */
function positions(deals: number): HiddenCards[] {
  return simulateDeals(deals).flatMap(({ events }) => {
    const deal = reviewDeal(events, 1, SEATING)!
    const tricks = deal.tricks.map((t) =>
      t.cards.map((c) => ({ seat: seatOf(c.player, SEATING), card: c.card })),
    )
    const trump = deal.contract!.declaration as Suit
    return tricks.flatMap((trick, t) =>
      trick.map(({ seat }, i) => {
        const fallen = [...tricks.slice(0, t), trick.slice(0, i)]
        const down = new Set(fallen.flat().map((c) => c.card))
        const left = SEATING.map((p) => deal.hands![p].filter((c) => !down.has(c)))
        const seats = [0, 1, 2, 3].filter((s) => s !== seat)
        return {
          cards: seats.flatMap((s) => left[s]),
          spots: left.map((h) => h.length),
          forbidden: impossibleCards(fallen, trump),
          seats,
        }
      }),
    )
  })
}

describe('dealing the hidden cards', () => {
  it('follows the exact law when a seat has shown a void', () => {
    // Seat 0 looks on and holds three spades, seat 1 has none left: five spades among
    // twenty-four cards, for seats 2 and 3, who fill their sixteen places from nineteen cards.
    const mine: Card[] = ['7s', '8s', '9s', '7h', '8h', '9h', '7d', '8d']
    const draw = layoutSampler({
      cards: DECK.filter((c) => !mine.includes(c)),
      spots: [8, 8, 8, 8],
      forbidden: [free(), suit('s'), free(), free()],
      seats: [1, 2, 3],
    })!
    const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k)
    const law = [0, 1, 2, 3, 4, 5].map((k) => (choose(5, k) * choose(11, 8 - k)) / choose(16, 8))
    expect(law.map((p) => Math.round(10_000 * p) / 100)).toEqual([1.28, 12.82, 35.9, 35.9, 12.82, 1.28])

    const N = 20_000
    const r = random(20_261_229)
    const seen = [0, 0, 0, 0, 0, 0]
    for (let i = 0; i < N; i++) seen[draw(r)[2].filter((c) => suitOf(c) === 's').length] += 1
    const chi2 = seen.reduce((sum, n, k) => sum + (n - N * law[k]) ** 2 / (N * law[k]), 0)
    // One fair draw in a thousand goes past this, with five degrees of freedom.
    expect(chi2, seen.map((n) => ((100 * n) / N).toFixed(2)).join(' ')).toBeLessThan(20.52)
  })

  it('always finds a layout on positions met in play, and it always fits', () => {
    const r = random(7)
    const met = positions(60)
    expect(met).toHaveLength(60 * 32)
    for (const at of met) {
      const draw = layoutSampler(at)
      expect(draw).not.toBeNull()
      for (let i = 0; i < 5; i++) {
        const hands = draw!(r)
        expect(at.seats.flatMap((s) => hands[s]).sort()).toEqual([...at.cards].sort())
        for (const s of at.seats) {
          expect(hands[s]).toHaveLength(at.spots[s])
          expect(hands[s].filter((c) => at.forbidden[s].has(c))).toEqual([])
        }
      }
    }
  }, 60_000)

  it('keeps a layout in proportion to its likelihood', () => {
    const mine = DECK.slice(0, 8)
    const draw = layoutSampler({
      cards: DECK.slice(8),
      spots: [8, 8, 8, 8],
      forbidden: [free(), free(), free(), free()],
      seats: [1, 2, 3],
    })!
    const r = random(99)
    // Seat 2 holds a given card once in three; three times likelier with it, three times in five.
    const withIt = (hands: Card[][]): boolean => hands[2].includes(DECK[20])
    const TIMES = 200
    let kept = 0
    for (let i = 0; i < TIMES; i++) {
      const layouts = likelyLayouts(draw, 20, (hands) => (withIt(hands) ? 3 : 1), r)
      expect(layouts.reduce((n, l) => n + l.times, 0)).toBe(20)
      kept += layouts.reduce((n, l) => n + (withIt(l.hands) ? l.times : 0), 0)
      expect(layouts.flatMap((l) => l.hands[0])).toEqual([])
      expect(layouts.every((l) => mine.every((c) => !l.hands.flat().includes(c)))).toBe(true)
    }
    expect(Math.abs(kept / (20 * TIMES) - 0.6)).toBeLessThan(0.02)
  }, 60_000)

  it('keeps them as they come when nothing makes one likelier', () => {
    const draw = layoutSampler({
      cards: DECK.slice(8),
      spots: [8, 8, 8, 8],
      forbidden: [free(), free(), free(), free()],
      seats: [1, 2, 3],
    })!
    const layouts = likelyLayouts(draw, 5, null, random(5))
    const r = random(5)
    expect(layouts).toEqual([1, 2, 3, 4, 5].map(() => ({ hands: draw(r), times: 1 })))
  })

  it('says so when nothing fits', () => {
    const nobody = { cards: ['As', 'Ah'] as Card[], spots: [0, 1, 1, 0], seats: [1, 2] }
    expect(layoutSampler({ ...nobody, forbidden: [free(), suit('s'), suit('s'), free()] })).toBeNull()
    expect(layoutSampler({ ...nobody, forbidden: [free(), free(), free(), free()] })).not.toBeNull()
  })
})
