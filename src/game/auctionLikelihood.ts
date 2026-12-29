/**
 * What the auction says of the hidden hands. Everyone at the table heard it: who opened, how
 * high, who raised his partner, who passed on what. Hands that match what their players said
 * are likelier than hands that do not, and the analysis imagines them more often.
 *
 * For each word of the auction, a scale says how far the hand would have gone in each suit
 * (`SCALES`): from its own cards to open, from the partner's bid on to raise him. The closer
 * the word to that reach, the likelier it is: at least what was bid, below the next bid for a
 * pass. A small share is left to words that follow no rule (`HABITS.whim`), so that one odd
 * bid never rules a hand out.
 *
 * The scale is not a way to bid well: it describes how the people of this table bid. It was
 * fitted on 1,731 words they said in 267 deals, and it holds in games it was not fitted on:
 * the true hands come out about fifteen times likelier than at random. Bots bid otherwise.
 *
 * Pure: no Vue, no Firestore.
 */
import type { BiddingEntry } from './bidding'
import { type Card, RANKS, type Rank, SUITS, type Suit } from './cards'
import { type Seating, seatOf } from './players'

/** What each thing of a hand adds to its reach in a suit, in points of auction. */
interface Scale {
  base: number
  /** In that suit: each card, then the ones that count more */
  trump: number
  jack: number
  nine: number
  ace: number
  ten: number
  /** The king and the queen together */
  belote: number
  /** Each card past the third */
  long: number
  /** In each other suit */
  sideAce: number
  /** The ten beside its ace */
  sideAceTen: number
  /** No card there, with three cards or more in the suit bid */
  void: number
  /** A lone card there that is not the ace, on the same condition */
  singleton: number
}

export const SCALES: { opening: Scale; raise: Scale } = {
  opening: {
    base: 24.18,
    trump: 12.21,
    jack: 18.18,
    nine: 11.24,
    ace: 4.05,
    ten: 0.47,
    belote: 6.13,
    long: -1.98,
    sideAce: 6.2,
    sideAceTen: 5.28,
    void: 1.46,
    singleton: -0.47,
  },
  /** Added to the partner's bid, in his suit */
  raise: {
    base: 0.92,
    trump: 3.07,
    jack: 18.16,
    nine: 15.64,
    ace: 5.62,
    ten: 2.6,
    belote: 9.52,
    long: 0.8,
    sideAce: 9.81,
    sideAceTen: 2.92,
    void: 3.22,
    singleton: -0.18,
  },
}

export const HABITS = {
  /** How loosely a word follows the reach of the hand, in points of auction */
  spread: 5.03,
  /** Same, for the choice between two suits */
  choice: 4.75,
  /** Added to the reach: the last to speak, everyone having passed */
  last: 6.26,
  /** a suit other than the partner's */
  otherSuit: 10.72,
  /** the partner's bid is the highest: no hurry to speak */
  partnerHolds: -11.86,
  /** a suit bid by both already */
  again: 27.43,
  /** Share of the words that follow no rule */
  whim: 0.0096,
  /** Share of the bids made at the lowest level open, however far the hand goes */
  creep: 0.46,
}

/** The highest bid in points, and the reach that capot and générale ask for. */
const TOP = 160
const ALL_TRICKS = 170
/** The bid the first word must beat to reach the lowest contract */
const START = 70

/** A word of the auction, and what its player had heard. */
interface Turn {
  seat: number
  /** The lowest bid open to him */
  floor: number
  /** What he bid, null for a pass */
  bid: { suit: number; value: number } | null
  /** The last bid of his partner */
  partner: { suit: number; value: number } | null
  /** The suit of his own last bid, -1 without one */
  ownSuit: number
  partnerHolds: boolean
  last: boolean
}

function turnsOf(auction: BiddingEntry[], seating: Seating): Turn[] {
  const turns: Turn[] = []
  const said: Turn['partner'][] = [null, null, null, null]
  let highest = START
  let holder = -1
  for (const [i, entry] of auction.entries()) {
    // A coinche closes the auction: what is said after it answers the coinche, not the hand.
    if (entry.kind === 'coinche' || entry.kind === 'surcoinche') break
    const seat = seatOf(entry.player, seating)
    const partnerSeat = (seat + 2) % 4
    const heard = {
      seat,
      floor: highest + 10,
      partner: said[partnerSeat],
      ownSuit: said[seat]?.suit ?? -1,
      partnerHolds: holder === partnerSeat,
      last: i === 3 && highest === START,
    }
    if (entry.kind === 'pass') {
      // Over the highest bid only capot is left: passing says next to nothing.
      if (highest < TOP) turns.push({ ...heard, bid: null })
    } else if (entry.kind === 'contract') {
      const bid = { suit: SUITS.indexOf(entry.suit), value: entry.value }
      turns.push({ ...heard, bid })
      said[seat] = bid
      highest = entry.value
      holder = seat
    } else {
      const suit = SUITS.indexOf(entry.declaration as Suit)
      if (suit >= 0) turns.push({ ...heard, bid: { suit, value: ALL_TRICKS } })
      break
    }
  }
  return turns
}

/** Suit and rank of each card, as numbers: thousands of hands are weighed for each card judged. */
const PLACE = new Map(
  SUITS.flatMap((s, suit) => RANKS.map((r, rank) => [`${r}${s}` as Card, { suit, rank }] as const)),
)
const bit = (r: Rank): number => 1 << RANKS.indexOf(r)
const [NINE, TEN, JACK, QUEEN, KING, ACE] = (['9', '10', 'J', 'Q', 'K', 'A'] as const).map(bit)

/** What the hand is worth in each suit on this scale. */
function worths(hand: Card[], scale: Scale): number[] {
  const held = [0, 0, 0, 0]
  const counts = [0, 0, 0, 0]
  for (const card of hand) {
    const { suit, rank } = PLACE.get(card)!
    held[suit] |= 1 << rank
    counts[suit] += 1
  }
  const has = (suit: number, cards: number): boolean => (held[suit] & cards) === cards
  return held.map((_, s) => {
    let worth = scale.base + scale.trump * counts[s] + scale.long * Math.max(0, counts[s] - 3)
    if (has(s, JACK)) worth += scale.jack
    if (has(s, NINE)) worth += scale.nine
    if (has(s, ACE)) worth += scale.ace
    if (has(s, TEN)) worth += scale.ten
    if (has(s, KING | QUEEN)) worth += scale.belote
    for (let other = 0; other < 4; other++) {
      if (other === s) continue
      if (has(other, ACE)) worth += scale.sideAce
      if (has(other, ACE | TEN)) worth += scale.sideAceTen
      if (counts[s] < 3) continue
      if (counts[other] === 0) worth += scale.void
      else if (counts[other] === 1 && !has(other, ACE)) worth += scale.singleton
    }
    return worth
  })
}

/** From 0 to 1 as `reach` goes past `level`, one half when it is right on it. */
const goesTo = (reach: number, level: number): number => 1 / (1 + Math.exp((level - reach) / HABITS.spread))

/** How likely this word is from a hand worth that much to open and to raise, suit by suit. */
function likelihoodOf(turn: Turn, opening: number[], raise: number[]): number {
  const { floor, bid, partner } = turn
  const reaches = opening.map((worth, suit) => {
    let reach = worth + (turn.last ? HABITS.last : 0)
    if (partner) {
      if (partner.suit !== suit) reach += HABITS.otherSuit
      else if (turn.ownSuit === suit) reach += HABITS.again
      else reach = partner.value + raise[suit]
    }
    return reach + (turn.partnerHolds ? HABITS.partnerHolds : 0)
  })
  const furthest = Math.max(...reaches)
  const pulls = reaches.map((reach) => Math.exp((reach - furthest) / HABITS.choice))
  const pull = pulls.reduce((a, b) => a + b, 0)

  let fits: number
  if (!bid) {
    fits = reaches.reduce((sum, reach, s) => sum + (pulls[s] / pull) * (1 - goesTo(reach, floor)), 0)
  } else {
    const reach = reaches[bid.suit]
    const least = goesTo(reach, bid.value)
    const exact = bid.value < TOP ? least - goesTo(reach, bid.value + 10) : least
    const creeps = bid.value === floor ? least : 0
    const level = bid.value === ALL_TRICKS ? least : HABITS.creep * creeps + (1 - HABITS.creep) * exact
    fits = (pulls[bid.suit] / pull) * level
  }
  /** Every word open to him: a pass, or each level left in each suit */
  const words = 1 + 4 * ((ALL_TRICKS - floor) / 10)
  return (1 - HABITS.whim) * fits + HABITS.whim / words
}

/**
 * How likely the auction is when the four hands dealt were these (by seat), up to a constant.
 * Null when it teaches nothing. `knower` is the seat the hands are imagined from: he sees his
 * own hand, so his own words teach him nothing.
 */
export function auctionLikelihood(
  auction: BiddingEntry[],
  seating: Seating,
  knower: number,
): ((hands: Card[][]) => number) | null {
  const turns = turnsOf(auction, seating).filter((t) => t.seat !== knower)
  if (turns.length === 0) return null
  const seats = [...new Set(turns.map((t) => t.seat))]
  return (hands) => {
    let likelihood = 1
    for (const seat of seats) {
      const opening = worths(hands[seat], SCALES.opening)
      const raise = worths(hands[seat], SCALES.raise)
      for (const turn of turns) if (turn.seat === seat) likelihood *= likelihoodOf(turn, opening, raise)
    }
    return likelihood
  }
}
