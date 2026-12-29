/**
 * The twenty points of the belote in the card-by-card analysis: they are only worth something
 * once said with both heads, so the odds of the contract must follow what was said at the table.
 */
import { describe, expect, it } from 'vitest'
import { type JudgedCard, analyzeCards } from '../cardAnalysis'
import type { Card } from '../cards'
import { applyPlayed, currentPlayer, newPlay } from '../play'
import { DEFAULT_SEATING as SEATING, teamOfPlayer } from '../players'
import { type ReviewedDeal, reviewDeal } from '../review'
import { simulateDeals } from './simulatedDeals'

const LAST_FIRST = [...Array(32).keys()].reverse()

/** The last card of the deal that was a choice, judged alone: the one with the most known. */
function lastJudged(deal: ReviewedDeal): { index: number; judged: JudgedCard } {
  for (const index of LAST_FIRST) {
    const [judged] = analyzeCards(deal, SEATING, { samples: 40, only: [index] })
    if (judged && judged.quality !== 'forced') return { index, judged }
  }
  throw new Error('no card of this deal was a choice')
}

/** Is a king or a queen of trumps still to fall after this card? */
const headAfter = (deal: ReviewedDeal, index: number): boolean =>
  deal.tricks
    .flatMap((t) => t.cards)
    .slice(index + 1)
    .some(
      ({ card }) => card === `K${deal.contract!.declaration}` || card === `Q${deal.contract!.declaration}`,
    )

describe('the last card judged and the outcome of the deal', () => {
  it.each([
    ['said with both heads', () => true],
    ['never said', () => false],
    ['said with the first head only', (half: 0 | 1) => half === 0],
  ])(
    'agree when the contract is given for sure, made or lost: belote %s',
    (_, says) => {
      let certain = 0
      for (const { events, made } of simulateDeals(120, 1, says)) {
        const deal = reviewDeal(events, 1, SEATING)!
        const { index, judged } = lastJudged(deal)
        if (judged.oddsAfter !== 0 && judged.oddsAfter !== 100) continue
        // A head that falls later is taken for said until it falls: only then is the end known.
        if (headAfter(deal, index)) continue
        certain += 1
        const cards = deal.tricks.map((t) => t.cards.map((c) => c.card).join(' ')).join(' | ')
        expect(judged.oddsAfter === 100, cards).toBe(made)
      }
      expect(certain).toBeGreaterThan(50)
    },
    60_000,
  )
})

/**
 * Viv takes 90 in clubs with the king and the queen, and her side makes 89 points of cards:
 * the belote alone decides. The king falls first, at the seventh trick.
 */
const CARDS =
  'Jc 8c Ac 10c As 9c Ks 10s 7h Jh Ah 8h Ad 7d 10d 8d 7s 9s 9h Jd 10h Kh Kc Qh 7c 8s Kd 9d Qc Js Qs Qd'

function decidedByBelote(beloteSaid: Card[]): ReviewedDeal {
  let state = newPlay('c', 'romain', SEATING)
  for (const card of CARDS.split(' ')) state = applyPlayed(state, currentPlayer(state)!, card as Card)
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
    dealer: 'roux',
    contract: { taker: 'viv', value: 90, declaration: 'c', capot: false, generale: false },
    auction: [],
    beloteSaid,
    tricks,
    hands: Object.fromEntries(
      SEATING.map((p) => [p, played.filter((c) => c.player === p).map((c) => c.card)]),
    ),
    lastTrickTeam: tricks[7].team,
    blitz: false,
  }
}

describe('a contract that only the belote saves', () => {
  /** From the king of trumps on, the first of the two heads to fall */
  const fromTheKing = [...Array(32).keys()].slice(CARDS.split(' ').indexOf('Kc'))
  const judge = (said: Card[]): JudgedCard[] =>
    analyzeCards(decidedByBelote(said), SEATING, { samples: 8, only: fromTheKing }).filter(
      (j) => j.quality !== 'forced',
    )

  it('is lost once a head has fallen without a word', () => {
    const odds = judge([]).map((j) => j.oddsAfter)
    expect(odds.length).toBeGreaterThan(0)
    expect(Math.max(...odds)).toBe(0)
  })

  it('is made when both heads were said', () => {
    expect(judge(['Kc', 'Qc']).at(-1)!.oddsAfter).toBe(100)
  })

  it('does not turn the forgotten word into a bad card: the choice is judged as if it were said', () => {
    const king = (said: Card[]) => judge(said).find((j) => j.card === 'Kc')!
    expect(king([]).quality).toBe(king(['Kc', 'Qc']).quality)
    expect(king([]).options).toEqual(king(['Kc', 'Qc']).options)
    expect(king([]).oddsAfter).toBeLessThan(king(['Kc', 'Qc']).oddsAfter)
  })
})
