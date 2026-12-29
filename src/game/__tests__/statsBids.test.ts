import { describe, expect, it } from 'vitest'
import type { ArchiveDeal } from '../archive'
import type { BiddingEntry } from '../bidding'
import type { Suit } from '../cards'
import { DEFAULT_SEATING } from '../players'
import {
  biddingOf,
  contractDeclaration,
  groupSituations,
  laidCoinches,
  situationOf,
  sumBidding,
  takeSituation,
  takesByTier,
  teamBidding,
} from '../statsBids'
import { BID_LEVELS } from '../statsBidding'

// Default seating: Romain and Viv against Benel and Roux.
const S = DEFAULT_SEATING
const bid = (player: string, value: number, suit: Suit): BiddingEntry => ({
  kind: 'contract',
  player,
  value,
  suit,
})
const pass = (player: string): BiddingEntry => ({ kind: 'pass', player })
const dealOf = (
  bids: BiddingEntry[],
  status: ArchiveDeal['status'] = 'made',
  extra: Partial<ArchiveDeal> = {},
): ArchiveDeal => {
  const last = [...bids]
    .reverse()
    .find((b) => b.kind === 'contract' || b.kind === 'capot' || b.kind === 'generale')
  return {
    dealNumber: 1,
    at: 0,
    dealer: 'roux',
    bids,
    taker: last?.player ?? null,
    value: last?.kind === 'contract' ? last.value : last ? 250 : 0,
    multiplier: 1,
    status,
    scores: [0, 0],
    desperate: false,
    ...extra,
  }
}

describe('the situation of a take', () => {
  it('A 80♠, B 90♠, A 100♠: A opens, B follows; the raises change nothing', () => {
    const d = dealOf([
      bid('romain', 80, 's'),
      pass('benel'),
      bid('viv', 90, 's'),
      pass('roux'),
      bid('romain', 100, 's'),
    ])
    expect(takeSituation(d, S)).toBe('opening')
    expect(situationOf(d, 'romain', S)).toBe('opening')
    expect(situationOf(d, 'viv', S)).toBe('support')
  })

  it('the taker who raises the colour of his partner takes in support', () => {
    const d = dealOf([bid('romain', 80, 'h'), pass('benel'), bid('viv', 110, 'h')])
    expect(takeSituation(d, S)).toBe('support')
    expect(situationOf(d, 'romain', S)).toBe('opening')
  })

  it('a partner who said another colour leaves the taker at the opening in his own', () => {
    const d = dealOf([bid('romain', 80, 'h'), pass('benel'), bid('viv', 90, 's')])
    expect(takeSituation(d, S)).toBe('opening')
    // Romain never said spades: no role in this contract.
    expect(situationOf(d, 'romain', S)).toBeNull()
  })

  it('the partner said the colour only after the first announcement of the taker in it', () => {
    // Viv says spades first, Romain raises later: Romain is in support, even though
    // he had spoken before (in hearts).
    const d = dealOf([
      bid('romain', 80, 'h'),
      bid('benel', 90, 'd'),
      bid('viv', 100, 's'),
      pass('roux'),
      bid('romain', 110, 's'),
    ])
    expect(takeSituation(d, S)).toBe('support')
    expect(situationOf(d, 'viv', S)).toBe('opening')
  })

  it('a colour opened by an opponent does not count: only the team is read', () => {
    const d = dealOf([
      pass('romain'),
      bid('benel', 80, 's'),
      bid('viv', 90, 's'),
      pass('roux'),
      bid('romain', 100, 's'),
    ])
    expect(situationOf(d, 'viv', S)).toBe('opening')
    expect(takeSituation(d, S)).toBe('support')
    expect(situationOf(d, 'benel', S)).toBeNull()
  })

  it('reads a capot or a générale by its declaration', () => {
    const d = dealOf([
      bid('romain', 80, 'c'),
      pass('benel'),
      { kind: 'capot', player: 'viv', declaration: 'c' },
    ])
    expect(contractDeclaration(d)).toBe('c')
    expect(takeSituation(d, S)).toBe('support')
  })

  it('has no situation when everybody passed', () => {
    const d = dealOf([pass('romain'), pass('benel'), pass('viv'), pass('roux')])
    expect(contractDeclaration(d)).toBeNull()
    expect(takeSituation(d, S)).toBeNull()
  })
})

describe('own takes at the opening and in support, with the success', () => {
  const deals = [
    // Romain opens, Viv raises and takes: Viv's take, in support, made.
    dealOf([bid('romain', 80, 's'), pass('benel'), bid('viv', 100, 's')], 'made'),
    // Romain alone in hearts: his take, at the opening, down.
    dealOf(
      [bid('romain', 90, 'h'), bid('benel', 100, 'd'), pass('viv'), pass('roux'), bid('romain', 110, 'h')],
      'down',
    ),
    // Benel opens, Roux raises and takes: Roux's take, in support, made.
    dealOf([bid('benel', 80, 'd'), pass('viv'), bid('roux', 90, 'd')], 'made'),
  ]

  it('counts the takes of the taker only, by situation, with those made', () => {
    const b = biddingOf(deals, S)
    expect(b.get('romain')).toMatchObject({ opening: 1, openingMade: 0, support: 0, supportMade: 0 })
    expect(b.get('viv')).toMatchObject({ opening: 0, support: 1, supportMade: 1 })
    expect(b.get('roux')).toMatchObject({ opening: 0, support: 1, supportMade: 1 })
    // Benel opened the diamonds, but Roux took: nothing for Benel.
    expect(b.get('benel')).toBeUndefined()
  })

  it('sums the takes of the group by situation, for the reference of each rate', () => {
    expect(groupSituations([...biddingOf(deals, S).values()])).toEqual({
      opening: { takes: 1, made: 0 },
      support: { takes: 2, made: 2 },
    })
  })
})

describe('coinches and surcoinches laid', () => {
  const coinche = (player: string): BiddingEntry => ({ kind: 'coinche', player })
  const surcoinche = (player: string): BiddingEntry => ({ kind: 'surcoinche', player })
  const deals = [
    // Benel coinches Romain's 100, which fails: won.
    dealOf([bid('romain', 100, 's'), coinche('benel')], 'down'),
    // Roux coinches Viv's 120, Viv surcoinches and makes it: coinche lost, surcoinche won.
    dealOf([bid('viv', 120, 'h'), coinche('roux'), surcoinche('viv')], 'made'),
    // Benel's coinche cost nothing: Romain won the game by making his contract.
    dealOf([bid('romain', 90, 'c'), coinche('benel')], 'made', { desperate: true }),
    // Viv surcoinches a coinched 80 of Romain, which fails: surcoinche lost.
    dealOf([bid('romain', 80, 'd'), coinche('roux'), surcoinche('viv')], 'down'),
  ]

  it('counts the coinches won when the contract fails, desperate ones aside', () => {
    const b = biddingOf(deals, S)
    expect(b.get('benel')).toMatchObject({ coinches: 1, coinchesWon: 1 })
    expect(b.get('roux')).toMatchObject({ coinches: 2, coinchesWon: 1 })
  })

  it('counts the surcoinches won when the contract is made', () => {
    expect(biddingOf(deals, S).get('viv')).toMatchObject({ surcoinches: 2, surcoinchesWon: 1, coinches: 0 })
  })

  it('lists every coinche and surcoinche laid, the desperate one marked', () => {
    const numbered = deals.map((d, i) => ({ ...d, dealNumber: i + 1 }))
    expect(laidCoinches(numbered)).toEqual([
      { dealNumber: 1, player: 'benel', kind: 'coinche', desperate: false, won: true },
      { dealNumber: 2, player: 'roux', kind: 'coinche', desperate: false, won: false },
      { dealNumber: 2, player: 'viv', kind: 'surcoinche', desperate: false, won: true },
      { dealNumber: 3, player: 'benel', kind: 'coinche', desperate: true, won: false },
      { dealNumber: 4, player: 'roux', kind: 'coinche', desperate: false, won: true },
      { dealNumber: 4, player: 'viv', kind: 'surcoinche', desperate: false, won: false },
    ])
  })

  it('counts a team as its two players added up, and the table as its two teams', () => {
    const lines = biddingOf(deals, S)
    const [romainViv, benelRoux] = teamBidding(lines, S)
    expect(romainViv).toMatchObject({ coinches: 0, coinchesWon: 0, surcoinches: 2, surcoinchesWon: 1 })
    expect(benelRoux).toMatchObject({ coinches: 3, coinchesWon: 2, surcoinches: 0, surcoinchesWon: 0 })
    // What the list of laid coinches counts is what the lines count.
    const counted = laidCoinches(deals).filter((c) => c.kind === 'coinche' && !c.desperate)
    expect(sumBidding([romainViv, benelRoux])).toMatchObject({
      coinches: counted.length,
      coinchesWon: counted.filter((c) => c.won).length,
    })
  })

  it('gives an empty line to a team that laid nothing and took nothing', () => {
    expect(teamBidding(new Map(), S)).toEqual([sumBidding([]), sumBidding([])])
    expect(sumBidding([])).toMatchObject({ coinches: 0, surcoinches: 0, opening: 0 })
  })
})

describe('the takes of a game, tier by tier', () => {
  const at = (tier: string): number => BID_LEVELS.indexOf(tier as (typeof BID_LEVELS)[number])

  it('count each contract at the tier of its last announcement, for its taker, made or failed', () => {
    const tiers = takesByTier([
      dealOf([bid('romain', 80, 's'), bid('benel', 90, 'h'), bid('romain', 100, 's')]),
      dealOf([bid('romain', 100, 'c')], 'down'),
      dealOf([bid('benel', 130, 'h')]),
    ])
    const romain = tiers.get('romain')!
    expect(romain.wins[at('100')]).toBe(1)
    expect(romain.losses[at('100')]).toBe(1)
    expect(romain.wins[at('80')]).toBe(0)
    expect(tiers.get('benel')!.wins[at('130')]).toBe(1)
    expect(tiers.has('viv')).toBe(false)
  })

  it('put a capot and a générale at their own tier, and leave out a deal nobody took', () => {
    const tiers = takesByTier([
      dealOf([{ kind: 'capot', player: 'viv', declaration: 's' }], 'capot'),
      dealOf([{ kind: 'generale', player: 'viv', declaration: 'h' }], 'down'),
      dealOf([pass('romain'), pass('benel'), pass('viv'), pass('roux')]),
    ])
    expect([...tiers.keys()]).toEqual(['viv'])
    expect(tiers.get('viv')!.wins[at('capot')]).toBe(1)
    expect(tiers.get('viv')!.losses[at('generale')]).toBe(1)
  })
})
