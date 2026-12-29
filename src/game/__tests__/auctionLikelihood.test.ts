import { describe, expect, it } from 'vitest'
import { auctionLikelihood } from '../auctionLikelihood'
import type { BiddingEntry } from '../bidding'
import { type Card, DECK, type Suit } from '../cards'
import { DEFAULT_SEATING as SEATING } from '../players'

/** What the auction says of a hand: everything here is about how two hands compare. */
const bid = (seat: number, value: number, suit: Suit): BiddingEntry => ({
  kind: 'contract',
  player: SEATING[seat],
  value,
  suit,
})
const pass = (seat: number): BiddingEntry => ({ kind: 'pass', player: SEATING[seat] })

/** The four hands, seat 1 holding `hand` and the others sharing the rest in order. */
function withSeatOne(hand: string): Card[][] {
  const mine = hand.split(' ') as Card[]
  const rest = DECK.filter((c) => !mine.includes(c))
  return [rest.slice(0, 8), mine, rest.slice(8, 16), rest.slice(16)]
}
const STRONG = withSeatOne('Js 9s 8s 7s Ah 7h 8d 7c')
const WEAK = withSeatOne('7s 8s 8h Qh 7d 9d 8c Qc')

describe('what the auction says of a hand', () => {
  it('a bid is likelier from a hand that holds it, a pass from one that does not', () => {
    const opened = auctionLikelihood([pass(0), bid(1, 100, 's')], SEATING, 0)!
    expect(opened(STRONG)).toBeGreaterThan(20 * opened(WEAK))
    const passed = auctionLikelihood([pass(0), pass(1)], SEATING, 0)!
    expect(passed(WEAK)).toBeGreaterThan(20 * passed(STRONG))
  })

  it('a bid is likelier from a hand long and strong in that suit than in another', () => {
    const spades = auctionLikelihood([bid(1, 90, 's')], SEATING, 0)!
    const clubs = auctionLikelihood([bid(1, 90, 'c')], SEATING, 0)!
    expect(spades(STRONG)).toBeGreaterThan(clubs(STRONG))
  })

  it('raising the partner is likelier with what helps his suit, however short the hand is there', () => {
    const auction = [bid(3, 80, 'h'), pass(0), bid(1, 100, 'h'), pass(2)]
    const raised = auctionLikelihood(auction, SEATING, 0)!
    const helps = withSeatOne('Jh 9h As 10s 8d 7d 8c 7c')
    const useless = withSeatOne('8h 7h Qs 9s 8d 7d Qc 7c')
    expect(raised(helps)).toBeGreaterThan(5 * raised(useless))
  })

  it('stops at the coinche: what is said after it answers the coinche, not the hand', () => {
    const auction: BiddingEntry[] = [bid(1, 100, 's'), { kind: 'coinche', player: SEATING[2] }]
    const after = auctionLikelihood([...auction, pass(3), pass(0), pass(1)], SEATING, 0)!
    expect(after(STRONG)).toBe(auctionLikelihood(auction, SEATING, 0)!(STRONG))
  })

  it('never rules a hand out: somebody may bid on nothing', () => {
    const said = auctionLikelihood([bid(1, 160, 'd')], SEATING, 0)!
    expect(said(WEAK)).toBeGreaterThan(0)
  })

  it('the player to judge learns nothing from his own words', () => {
    expect(auctionLikelihood([pass(0), bid(1, 80, 's')], SEATING, 1)!(STRONG)).toBe(
      auctionLikelihood([pass(0)], SEATING, 1)!(STRONG),
    )
    expect(auctionLikelihood([bid(1, 80, 's')], SEATING, 1)).toBeNull()
  })

  it('says nothing when nobody spoke', () => {
    expect(auctionLikelihood([], SEATING, 0)).toBeNull()
  })
})
