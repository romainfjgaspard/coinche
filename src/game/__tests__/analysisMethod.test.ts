/**
 * Holds the version of the analysis method to the method itself. A few fixed deals are
 * analysed and what comes out is shortened to a fingerprint, with the settings: a change of
 * the samples, the seed, the thresholds, the drawing of the hidden hands or the solver all
 * show in it. The fingerprint of each version is kept next to its number.
 */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { ANALYSIS_VERSION, FINGERPRINTS, SAMPLES, SEED } from '../analysisMethod'
import { POINTS_THRESHOLD, THRESHOLDS, analyzeCards } from '../cardAnalysis'
import type { BiddingEntry } from '../bidding'
import type { Card, Suit } from '../cards'
import { applyPlayed, currentPlayer, newPlay } from '../play'
import { DEFAULT_SEATING as SEATING, type PlayerId, teamOfPlayer } from '../players'
import type { ReviewedDeal } from '../review'

interface FixedDeal {
  leader: PlayerId
  taker: PlayerId
  trump: Suit
  value: number
  capot?: boolean
  /** The first card judged: the first trick of a deal can take most of its time */
  from: number
  /** Before the first card: `viv 80s`, `benel -` for a pass */
  auction: string
  /** The king and the queen of trumps played with their « belote » said */
  said?: Card[]
  /** The 32 cards in the order they were played */
  cards: string
}

const SPADES: FixedDeal = {
  leader: 'viv',
  taker: 'benel',
  trump: 's',
  value: 100,
  from: 0,
  auction: 'viv 80h, roux -, romain 90h, benel 100s, viv -, roux -, romain -',
  cards:
    '8c Ac 7c 10c 9s 7s 8s Qs Js Ks Ad 10s Ah 9h Kh 7h 8d Jd 7d 10d 10h Jh Qh 8h Kd Qd 9c 9d Kc Qc As Jc',
}
const NINETY: FixedDeal = {
  leader: 'romain',
  taker: 'viv',
  trump: 'c',
  value: 90,
  from: 0,
  auction: 'romain 80c, benel -, viv 90c, roux -, romain -, benel -',
  said: ['Kc', 'Qc'],
  cards:
    'Jc 8c Ac 10c As 9c Ks 10s 7h Jh Ah 8h Ad 7d 10d 8d 7s 9s 9h Jd 10h Kh Kc Qh 7c 8s Kd 9d Qc Js Qs Qd',
}
const DEALS: FixedDeal[] = [
  SPADES,
  { ...SPADES, capot: true, value: 250, auction: 'viv -, roux -, romain -, benel capot' },
  // 89 points of cards for a contract of 90, king and queen of trumps in the taker's hand:
  // whether the belote counts decides the contract. Said with both heads, then forgotten.
  NINETY,
  { ...NINETY, said: [], from: 20 },
  {
    leader: 'viv',
    taker: 'romain',
    trump: 'h',
    value: 130,
    from: 4,
    auction: 'viv 80d, roux 90h, benel -, romain 130h, viv -, roux -, benel -',
    cards:
      'Jh Kh Qh 7s 7h 9h 7d 10s 8s Ks Js Ac As Qs Ad 9s 10d 8d 9d Jd Kd 8c 10c Qd 7c Kc 8h Jc Ah 10h Qc 9c',
  },
]

/** Enough layouts for the drawing to show, few enough for the test to stay short. */
const FEW = 2

const entry = (words: string): BiddingEntry => {
  const [player, said] = words.split(' ')
  if (said === '-') return { kind: 'pass', player }
  if (said === 'capot') return { kind: 'capot', player, declaration: 's' }
  return { kind: 'contract', player, value: Number(said.slice(0, -1)), suit: said.slice(-1) as Suit }
}

function reviewed(d: FixedDeal): ReviewedDeal {
  let state = newPlay(d.trump, d.leader, SEATING)
  for (const card of d.cards.split(' ')) state = applyPlayed(state, currentPlayer(state)!, card as Card)
  const tricks = state.completed.map((t, i) => ({
    number: i + 1,
    cards: t.plays,
    winner: t.winner,
    team: teamOfPlayer(t.winner, SEATING),
    points: t.points,
  }))
  const played = tricks.flatMap((t) => t.cards)
  return {
    number: 1,
    dealer: 'benel',
    contract: {
      taker: d.taker,
      value: d.value,
      declaration: d.trump,
      capot: d.capot ?? false,
      generale: false,
    },
    auction: d.auction.split(', ').map(entry),
    beloteSaid: d.said ?? [],
    tricks,
    hands: Object.fromEntries(
      SEATING.map((p) => [p, played.filter((c) => c.player === p).map((c) => c.card)]),
    ),
    lastTrickTeam: tricks[7].team,
    blitz: false,
  }
}

const round = (n: number): number => Math.round(n * 1e6) / 1e6

function fingerprint(): string {
  const outcomes = DEALS.map((d) =>
    analyzeCards(reviewed(d), SEATING, {
      samples: FEW,
      seed: SEED,
      only: [...Array(32).keys()].slice(d.from),
    }).map((j) => [
      j.trick,
      j.player,
      j.card,
      j.quality,
      round(j.oddsLoss),
      round(j.pointsLoss),
      j.bestOption,
      round(j.oddsAfter),
      j.options.map((o) => [o.card, round(o.odds), round(o.points)]),
    ]),
  )
  const method = { SAMPLES, SEED, THRESHOLDS, POINTS_THRESHOLD, outcomes }
  return createHash('sha256').update(JSON.stringify(method)).digest('hex').slice(0, 16)
}

describe('the method of the analysis and its version', () => {
  it('go together: another method is another version', () => {
    const now = fingerprint()
    const expected = FINGERPRINTS[ANALYSIS_VERSION]
    const next = ANALYSIS_VERSION + 1
    expect(
      now,
      expected === undefined
        ? `Version ${ANALYSIS_VERSION} of the analysis has no fingerprint: add the line ` +
            `« ${ANALYSIS_VERSION}: '${now}', » to FINGERPRINTS in src/game/analysisMethod.ts.`
        : `The analysis no longer judges the cards as its version ${ANALYSIS_VERSION} does. ` +
            'Not intended? Undo it: the analyses already kept would mix with others that mean something else. ' +
            `Intended? In src/game/analysisMethod.ts, set ANALYSIS_VERSION to ${next} and add the line ` +
            `« ${next}: '${now}', » to FINGERPRINTS, leaving the older lines as they are.`,
    ).toBe(expected)
  }, 60_000)

  it('the current version is the last one listed', () => {
    expect(Math.max(...Object.keys(FINGERPRINTS).map(Number))).toBe(ANALYSIS_VERSION)
  })
})
