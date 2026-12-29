/**
 * Whole deals for the tests: bid and played by the simple bot through the real engine, and
 * handed back as the journal keeps them, auction, belotes and count included.
 */
import { type BiddingEntry, apply, currentBidder, newBidding, outcome } from '../bidding'
import { chooseBid, chooseCard, shouldCoinche } from '../bot'
import { type Card, DECK, shuffle } from '../cards'
import { random } from '../cardAnalysis'
import { dealHands } from '../deal'
import type { GameEvent } from '../events'
import { applyPlayed, canDeclareBelote, currentPlayer, newPlay, playableFor, tricksForScoring } from '../play'
import { DEFAULT_SEATING as SEATING, type PlayerId, nextPlayer, seatOf } from '../players'
import { declaredBelote } from '../replay'
import { scoreDeal } from '../scoring'

/** Is the belote said with this head? The first one played is 0, the second 1. */
export type SaysBelote = (half: 0 | 1) => boolean

export interface SimulatedDeal {
  events: GameEvent[]
  hands: Record<PlayerId, Card[]>
  made: boolean
}

/** One deal; null when the four players pass. */
export function simulateDeal(seed: number, says: SaysBelote = () => true): SimulatedDeal | null {
  const dealer = SEATING[seed % 4]
  const hands = dealHands(shuffle([...DECK], random(seed * 7919)), dealer, SEATING) as Record<
    PlayerId,
    Card[]
  >
  const events: GameEvent[] = []
  const write = (e: Record<string, unknown>) =>
    void events.push({ ...e, seq: events.length + 1, at: 0 } as GameEvent)
  write({ type: 'deal_started', dealNumber: 1, dealer, cut: 3 })

  let auction = newBidding(dealer, SEATING)
  const speak = (entry: BiddingEntry) => {
    auction = apply(auction, entry)
    if (entry.kind === 'coinche') write({ type: 'coinche', player: entry.player })
    else write({ type: 'bid', player: entry.player, round: 1, entry })
  }
  for (let player = currentBidder(auction); player; player = currentBidder(auction)) {
    const coinched = auction.entries.some((e) => e.kind === 'coinche')
    const against = SEATING.find((p) => shouldCoinche(hands[p], auction, p))
    if (against) {
      speak({ kind: 'coinche', player: against })
      continue
    }
    const bid = coinched ? null : chooseBid(hands[player], auction, player)
    speak(bid ? { kind: 'contract', player, value: bid.value, suit: bid.trump } : { kind: 'pass', player })
  }
  const contract = outcome(auction)
  if (contract.status !== 'contract') return null
  const { taker, value, trump, declaration, multiplier, capot, generale } = contract
  write({ type: 'contract_set', taker, value, trump, declaration, multiplier, capot, generale })

  const left = Object.fromEntries(SEATING.map((p) => [p, [...hands[p]]])) as Record<PlayerId, Card[]>
  let play = newPlay(trump, nextPlayer(dealer, SEATING), SEATING)
  let heads = 0
  let said = 0
  while (play.completed.length < 8) {
    const player = currentPlayer(play)!
    const { current, completed } = play
    const card = chooseCard(
      { me: player, seating: SEATING, hand: left[player], trump, taker, current, completed },
      playableFor(play, player, left[player]),
    )
    write({
      type: 'card_played',
      player,
      card,
      trickNumber: completed.length + 1,
      position: current.length,
    })
    const holdsBoth =
      hands[player].includes(`K${trump}` as Card) && hands[player].includes(`Q${trump}` as Card)
    if (holdsBoth && (card === `K${trump}` || card === `Q${trump}`)) {
      const half = heads as 0 | 1
      if (canDeclareBelote(play, player, card, left[player], trump, said > 0) && says(half)) {
        write({ type: 'belote_declared', player, half: said ? 'rebelote' : 'belote' })
        said += 1
      }
      heads += 1
    }
    left[player] = left[player].filter((c) => c !== card)
    play = applyPlayed(play, player, card)
    if (play.completed.length > completed.length) {
      const trick = play.completed.at(-1)!
      write({
        type: 'trick_done',
        trickNumber: play.completed.length,
        winner: trick.winner,
        cards: trick.plays.map((p) => p.card),
        points: trick.points,
        cut: false,
        overcut: false,
      })
    }
  }
  const declaredBy = declaredBelote(events)
  const count = scoreDeal(
    tricksForScoring(play),
    { takerSeat: seatOf(taker, SEATING), value, trump, multiplier, capot, generale },
    undefined,
    declaredBy ? seatOf(declaredBy, SEATING) : null,
  )
  return { events, hands, made: count.status !== 'down' }
}

/** The first `n` deals played out, from a seed. */
export function simulateDeals(n: number, from = 1, says?: SaysBelote): SimulatedDeal[] {
  const out: SimulatedDeal[] = []
  for (let seed = from; out.length < n; seed++) {
    const deal = simulateDeal(seed, says)
    if (deal) out.push(deal)
  }
  return out
}
