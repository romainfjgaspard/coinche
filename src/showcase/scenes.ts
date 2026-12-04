/**
 * The frozen games of the showcase: for each moment, what the session store would hold
 * (the game document, its journal, my hand), so that the real components draw the table
 * without any database (docs/DECOR.md).
 *
 * Pure, and built through the game's own engine: the bids and the cards are checked as
 * they would be at a real table, the tricks and the count are computed, never typed in.
 * The deal is always the same, so that two captures of a moment are the same file.
 */
import type { GameDoc } from '../firebase/game'
import type { EncDealLine, EncDoc } from '../firebase/enculette'
import { type BiddingEntry, apply, newBidding, outcome } from '../game/bidding'
import type { Card, Suit } from '../game/cards'
import type { GameEvent, NewEvent } from '../game/events'
import { type PlayState, currentPlayer, newPlay, play, trickFlags } from '../game/play'
import { type PlayerId, type Seating, nextPlayer, seatOf } from '../game/players'
import { ENGINE_VERSION, RULES } from '../game/rules'
import { scoreDeal } from '../game/scoring'
import {
  type DealState,
  type Seating3,
  currentPlayer as encCurrentPlayer,
  newDeal,
  play as encPlay,
  playable as encPlayable,
  scoreDeal as encScoreDeal,
  winnersOf,
} from '../enculette/engine'
import { type Moment, TRANSITIONS, type Transition } from './address'

export { TRANSITIONS }

/** A code no real game can have: real codes leave out the I and the O. */
export const SHOWCASE_CODE = 'VITR'
/** Who the showcase is seen by. */
export const ME: PlayerId = 'romain'

export interface CoincheScene {
  code: string
  playerId: PlayerId
  game: GameDoc
  events: GameEvent[]
  hand: Card[]
}

export interface EnculetteScene {
  code: string
  playerId: PlayerId
  game: EncDoc
  hand: Card[]
}

// ——— The coinche ————————————————————————————————————————————————————————————————

/** Me and Viv against Benel and Roux; Roux deals, so I speak and lead first. */
const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const DEALER: PlayerId = 'roux'
const HANDS: Record<PlayerId, Card[]> = {
  romain: ['Jh', '9h', 'Ah', 'Kh', 'As', '10s', '7d', '8c'],
  benel: ['10h', '8h', 'Ks', 'Qs', 'Js', '10d', 'Kd', '9c'],
  viv: ['Qh', '7h', 'Ac', '10c', 'Kc', 'Ad', '9s', '8s'],
  roux: ['7s', 'Qd', 'Jd', '9d', '8d', 'Qc', 'Jc', '7c'],
}
/** Each player's first bid: mine, then around the table. */
const BIDS: Record<'bidding' | 'coinche' | 'contract' | 'tooHigh', BiddingEntry[]> = {
  bidding: [
    { kind: 'contract', player: 'romain', value: 80, suit: 'h' },
    { kind: 'contract', player: 'benel', value: 90, suit: 's' },
    { kind: 'pass', player: 'viv' },
    { kind: 'pass', player: 'roux' },
  ],
  coinche: [
    { kind: 'contract', player: 'romain', value: 80, suit: 'h' },
    { kind: 'pass', player: 'benel' },
    { kind: 'pass', player: 'viv' },
    { kind: 'coinche', player: 'roux' },
  ],
  contract: [
    { kind: 'contract', player: 'romain', value: 80, suit: 'h' },
    { kind: 'pass', player: 'benel' },
    { kind: 'pass', player: 'viv' },
    { kind: 'pass', player: 'roux' },
  ],
  /** The same cards, a contract they cannot make: 140 asked, 130 taken. */
  tooHigh: [
    { kind: 'contract', player: 'romain', value: 140, suit: 'h' },
    { kind: 'pass', player: 'benel' },
    { kind: 'pass', player: 'viv' },
    { kind: 'pass', player: 'roux' },
  ],
}
/** Who strikes the table, seen from my seat: Roux coinches my contract, I surcoinche it. */
export const STRIKERS = { coinche: 'right', surcoinche: 'me' } as const

/**
 * The whole deal, trick by trick from its leader: Romain's 80 hearts made, 130 to 32.
 * The play of the card stops after ten cards, half of the third trick laid, my turn.
 */
const TRICKS: Card[][] = [
  ['Jh', '8h', '7h', '7s'],
  ['7d', '10d', 'Ad', '8d'],
  ['Ac', 'Qc', '8c', '9c'],
  ['10c', 'Jc', '10s', '10h'],
  ['Ks', '9s', '9d', 'As'],
  ['Ah', 'Qs', 'Qh', 'Jd'],
  ['9h', 'Js', '8s', '7c'],
  ['Kh', 'Kd', 'Kc', 'Qd'],
]
const CARDS = TRICKS.flat()
const HALF_TRICK = 10

/** The game in the middle of the evening, then near its end. */
const MID_GAME = { dealNumber: 5, scores: [340, 260] as [number, number] }
const LAST_DEAL = { dealNumber: 14, scores: [940, 610] as [number, number] }
/** A fixed evening, so that nothing on screen depends on the day of the capture. */
const START = Date.UTC(2026, 11, 3, 19, 30)

/** The journal, numbered as the database would. */
class Journal {
  readonly events: GameEvent[] = []
  add(e: NewEvent): void {
    const seq = this.events.length + 1
    this.events.push({ ...e, seq, at: START + seq * 4000 } as GameEvent)
  }
}

function gameDoc(fields: Partial<GameDoc>): GameDoc {
  return {
    seats: Object.fromEntries(SEATING.map((p) => [p, { uid: `uid-${p}` }])),
    seatedUids: SEATING.map((p) => `uid-${p}`),
    dealer: DEALER,
    seating: SEATING,
    phase: 'lobby',
    dealNumber: 0,
    scores: [0, 0],
    eventSeq: 0,
    moveSeq: 0,
    createdAt: null,
    target: 1000,
    blitz: false,
    creatorId: ME,
    ...fields,
  }
}

function created(journal: Journal): void {
  journal.add({
    type: 'game_created',
    seats: Object.fromEntries(SEATING.map((p) => [p, `uid-${p}`])),
    seating: SEATING,
    rules: RULES,
    engineVersion: ENGINE_VERSION,
  })
}

/** The bids, checked one by one; the contract written once they close. */
function speak(journal: Journal, entries: BiddingEntry[]): ReturnType<typeof outcome> {
  let state = newBidding(DEALER, SEATING)
  for (const entry of entries) {
    state = apply(state, entry)
    if (entry.kind === 'coinche' || entry.kind === 'surcoinche')
      journal.add({ type: entry.kind, player: entry.player })
    else journal.add({ type: 'bid', player: entry.player, round: 1, entry })
  }
  const result = outcome(state)
  if (result.status === 'contract') {
    journal.add({
      type: 'contract_set',
      taker: result.taker,
      value: result.value,
      trump: result.trump,
      declaration: result.declaration,
      multiplier: result.multiplier,
      capot: result.capot,
      generale: result.generale,
    })
  }
  return result
}

/** The first `count` cards of the deal, each checked against its player's hand. */
function lay(journal: Journal, trump: Suit, count: number) {
  const hands = Object.fromEntries(SEATING.map((p) => [p, [...HANDS[p]]])) as Record<PlayerId, Card[]>
  let state: PlayState = newPlay(trump, nextPlayer(DEALER, SEATING), SEATING)
  for (const card of CARDS.slice(0, count)) {
    const player = currentPlayer(state)!
    journal.add({
      type: 'card_played',
      player,
      card,
      trickNumber: state.completed.length + 1,
      position: state.current.length,
    })
    state = play(state, player, card, hands[player])
    hands[player] = hands[player].filter((c) => c !== card)
    if (state.current.length === 0) {
      const trick = state.completed.at(-1)!
      journal.add({
        type: 'trick_done',
        trickNumber: state.completed.length,
        winner: trick.winner,
        cards: trick.plays.map((p) => p.card),
        points: trick.points,
        ...trickFlags(trick, trump),
      })
    }
  }
  return { state, hands }
}

/** The count of a deal played out, as the table writes it. */
function countDeal(
  journal: Journal,
  dealNumber: number,
  state: PlayState,
  contract: { taker: PlayerId; value: number; trump: Suit },
) {
  const r = scoreDeal(
    state.completed.map((t) => t.plays.map((p) => ({ seat: seatOf(p.player, SEATING), card: p.card }))),
    {
      takerSeat: seatOf(contract.taker, SEATING),
      value: contract.value,
      trump: contract.trump,
      multiplier: 1,
      capot: false,
      generale: false,
    },
  )
  journal.add({
    type: 'deal_done',
    dealNumber,
    status: r.status,
    cardPoints: r.cardPoints,
    compared: r.compared,
    scores: r.scores,
    beloteDeclaredBy: null,
    beloteForgottenBy: null,
    shameStar: null,
  })
  return r.scores
}

/** Who a scene is seen by: me, unless the showcase asks for another seat. */
export interface SceneView {
  /** The play of the card stopped at the start of a trick, that many tricks gathered. */
  tricks?: number | null
  viewer?: PlayerId | null
}

/** A deal of the showcase, built step by step through the engine. */
function dealScene(
  at: { dealNumber: number; scores: [number, number] },
  step:
    | { bids: BiddingEntry[] }
    | { cards: number }
    | { counted: true; over?: boolean }
    | { surcoinche: true }
    | { nextDeal: true },
  contractBids: BiddingEntry[] = BIDS.contract,
  viewer: PlayerId = ME,
): CoincheScene {
  const journal = new Journal()
  created(journal)
  const scene = (game: Partial<GameDoc>, hand: Card[]): CoincheScene => ({
    code: SHOWCASE_CODE,
    playerId: viewer,
    game: gameDoc({ ...game, eventSeq: journal.events.length }),
    events: journal.events,
    hand,
  })
  journal.add({ type: 'deal_started', dealNumber: at.dealNumber, dealer: DEALER, cut: 16 })
  const base = { dealNumber: at.dealNumber, scores: at.scores }
  if ('bids' in step) {
    speak(journal, step.bids)
    return scene({ ...base, phase: 'bidding' }, HANDS[viewer])
  }
  if ('surcoinche' in step) {
    speak(journal, [...BIDS.coinche, { kind: 'surcoinche', player: ME }])
    return scene({ ...base, phase: 'playing' }, HANDS[viewer])
  }

  const contract = speak(journal, contractBids)
  if (contract.status !== 'contract' || !contract.trump) throw new Error('The showcase deal has no contract')
  const trump = contract.trump
  if ('cards' in step) {
    const { hands } = lay(journal, trump, step.cards)
    return scene({ ...base, phase: 'playing' }, hands[viewer])
  }

  const { state } = lay(journal, trump, CARDS.length)
  const dealScores = countDeal(journal, at.dealNumber, state, { ...contract, trump })
  const scores: [number, number] = [at.scores[0] + dealScores[0], at.scores[1] + dealScores[1]]
  const next = nextPlayer(DEALER, SEATING)
  if ('nextDeal' in step) {
    journal.add({ type: 'deal_started', dealNumber: at.dealNumber + 1, dealer: next, cut: 12 })
    return scene({ dealNumber: at.dealNumber + 1, scores, phase: 'bidding', dealer: next }, HANDS[viewer])
  }
  if (!step.over) return scene({ ...base, phase: 'scoring', scores, dealer: next }, [])
  journal.add({
    type: 'game_over',
    scores,
    winner: scores[0] > scores[1] ? 0 : 1,
    deals: at.dealNumber,
  })
  return scene({ ...base, phase: 'finished', scores }, [])
}

export function coincheScene(moment: Moment, view: SceneView = {}): CoincheScene {
  const viewer = view.viewer ?? ME
  if (moment === 'lobby') {
    const journal = new Journal()
    created(journal)
    return {
      code: SHOWCASE_CODE,
      playerId: viewer,
      game: gameDoc({ eventSeq: journal.events.length }),
      events: journal.events,
      hand: [],
    }
  }
  const at = moment === 'game-end' ? LAST_DEAL : MID_GAME
  if (moment === 'bidding' || moment === 'coinche')
    return dealScene(at, { bids: BIDS[moment] }, BIDS.contract, viewer)
  if (moment === 'play') {
    const cards = view.tricks != null ? 4 * view.tricks : HALF_TRICK
    return dealScene(at, { cards }, BIDS.contract, viewer)
  }
  return dealScene(at, { counted: true, over: moment === 'game-end' }, BIDS.contract, viewer)
}

/** The scene before a change, and the scene after it, at the coinche table. */
export function transitionScenes(then: Transition): [CoincheScene, CoincheScene] {
  switch (then) {
    case 'next-card':
      return [dealScene(MID_GAME, { cards: HALF_TRICK }), dealScene(MID_GAME, { cards: HALF_TRICK + 1 })]
    case 'gather':
      return [dealScene(MID_GAME, { cards: HALF_TRICK + 1 }), dealScene(MID_GAME, { cards: HALF_TRICK + 2 })]
    case 'coinche':
      return [dealScene(MID_GAME, { bids: BIDS.coinche.slice(0, -1) }), coincheScene('coinche')]
    case 'surcoinche':
      return [coincheScene('coinche'), dealScene(MID_GAME, { surcoinche: true })]
    case 'deal-end':
      return [dealScene(MID_GAME, { cards: CARDS.length - 1 }), coincheScene('deal-end')]
    case 'fall':
      return [
        dealScene(MID_GAME, { cards: CARDS.length - 1 }, BIDS.tooHigh),
        dealScene(MID_GAME, { counted: true }, BIDS.tooHigh),
      ]
    case 'next-deal':
      return [coincheScene('deal-end'), dealScene(MID_GAME, { nextDeal: true })]
    case 'game-end':
      return [dealScene(LAST_DEAL, { cards: CARDS.length - 1 }), coincheScene('game-end')]
  }
}

// ——— The enculette ——————————————————————————————————————————————————————————————

/** Benel and Viv on my left and right; Viv deals, so I lead first. */
const SEATING3: Seating3 = ['romain', 'benel', 'viv']
const DEALER3: PlayerId = 'viv'
const HANDS3: Record<PlayerId, Card[]> = {
  romain: ['As', 'Ks', '9s', 'Ah', '10h', 'Jd', 'Qc', '9c'],
  benel: ['10s', 'Qs', 'Kh', '9h', 'Ad', 'Kd', 'Ac', 'Jc'],
  viv: ['Js', 'Qh', 'Jh', '10d', 'Qd', '9d', '10c', 'Kc'],
}
/** Two tricks, then two cards of the third: my turn. */
const OPENING3: Card[] = ['9s', '10s', 'Js', 'Ad', '9d', 'Jd', 'Kh', 'Qh']
/** Deals already on the score sheet, each worth 162 points, repeated in turn. */
const PAST: Pick<EncDealLine, 'points' | 'tricks' | 'trump'>[] = [
  { points: { romain: 40, benel: 70, viv: 52 }, tricks: { romain: 2, benel: 4, viv: 2 }, trump: 'h' },
  { points: { romain: 80, benel: 32, viv: 50 }, tricks: { romain: 4, benel: 2, viv: 2 }, trump: 's' },
  { points: { romain: 52, benel: 60, viv: 50 }, tricks: { romain: 3, benel: 3, viv: 2 }, trump: 'd' },
  { points: { romain: 30, benel: 52, viv: 80 }, tricks: { romain: 2, benel: 3, viv: 3 }, trump: 'c' },
]

function pastLines(n: number): EncDealLine[] {
  return Array.from({ length: n }, (_, i) => ({
    ...PAST[i % PAST.length],
    dealNumber: i + 1,
    dealer: SEATING3[i % 3],
    capot: null,
  }))
}

function sum(lines: EncDealLine[]): Record<PlayerId, number> {
  const totals: Record<PlayerId, number> = Object.fromEntries(SEATING3.map((p) => [p, 0]))
  for (const l of lines) for (const p of SEATING3) totals[p] += l.points[p]
  return totals
}

function encDoc(fields: Partial<EncDoc>): EncDoc {
  return {
    seats: Object.fromEntries(SEATING3.map((p) => [p, { uid: `uid-${p}` }])),
    seatedUids: SEATING3.map((p) => `uid-${p}`),
    creatorId: ME,
    seating: SEATING3,
    dealer: DEALER3,
    phase: 'lobby',
    dealNumber: 0,
    plays: [],
    totals: Object.fromEntries(SEATING3.map((p) => [p, 0])),
    history: [],
    target: 500,
    winners: [],
    eventSeq: 0,
    createdAt: null,
    ...fields,
  }
}

/** The cards, each checked: the given ones, then each player's first playable card. */
function layEnc(given: Card[], total: number) {
  const hands = Object.fromEntries(SEATING3.map((p) => [p, [...HANDS3[p]]])) as Record<PlayerId, Card[]>
  let state: DealState = newDeal(SEATING3, DEALER3)
  const plays: { player: PlayerId; card: Card }[] = []
  for (let i = 0; i < total; i++) {
    const player = encCurrentPlayer(state)!
    const card = given[i] ?? encPlayable(state, hands[player])[0]
    state = encPlay(state, player, card, hands[player])
    hands[player] = hands[player].filter((c) => c !== card)
    plays.push({ player, card })
  }
  return { state, hands, plays }
}

/** The scene before the end of the enculette's game, its last card still in hand, and the end. */
export function enculetteTransition(then: 'game-end'): [EnculetteScene, EnculetteScene] {
  const after = enculetteScene(then)
  const past = after.game.history.slice(0, -1)
  const { hands, plays } = layEnc(OPENING3, 23)
  const before: EnculetteScene = {
    ...after,
    game: encDoc({
      dealNumber: past.length + 1,
      history: past,
      totals: sum(past),
      phase: 'playing',
      plays,
    }),
    hand: hands[ME],
  }
  return [before, after]
}

export function enculetteScene(moment: Moment, view: SceneView = {}): EnculetteScene {
  const scene = (game: Partial<EncDoc>, hand: Card[]): EnculetteScene => ({
    code: SHOWCASE_CODE,
    playerId: ME,
    game: encDoc(game),
    hand,
  })
  if (moment === 'lobby') return scene({}, [])

  const past = pastLines(moment === 'game-end' ? 8 : 2)
  const before = sum(past)
  const base = { dealNumber: past.length + 1, history: past, totals: before }
  if (moment !== 'deal-end' && moment !== 'game-end') {
    const { hands, plays } = layEnc(OPENING3, view.tricks != null ? 3 * view.tricks : OPENING3.length)
    return scene({ ...base, phase: 'playing', plays }, hands[ME])
  }

  const { state, plays } = layEnc(OPENING3, 24)
  const r = encScoreDeal(state)
  const totals = Object.fromEntries(SEATING3.map((p) => [p, before[p] + r.points[p]]))
  const history = [
    ...past,
    {
      dealNumber: base.dealNumber,
      dealer: DEALER3,
      points: r.points,
      tricks: r.tricks,
      trump: r.trump,
      capot: r.capot,
    },
  ]
  const over = moment === 'game-end'
  return scene(
    {
      ...base,
      phase: over ? 'finished' : 'scoring',
      plays,
      totals,
      history,
      winners: over ? winnersOf(totals) : [],
    },
    [],
  )
}
