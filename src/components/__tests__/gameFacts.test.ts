import { describe, expect, it } from 'vitest'
import type { LaidCoinche } from '../../game/statsBids'
import { biggestDealFact, coinchesFact } from '../gameFacts'

const name = (p: string): string => p[0].toUpperCase() + p.slice(1)
const teamName = (team: 0 | 1): string => (team === 0 ? 'Romain & Viv' : 'Benel & Roux')
const laid = (
  dealNumber: number,
  player: string,
  won: boolean,
  extra: Partial<LaidCoinche> = {},
): LaidCoinche => ({ dealNumber, player, kind: 'coinche', desperate: false, won, ...extra })

describe('the « Coinches » card of a game', () => {
  it('writes won out of laid, in that order, and who coinched when', () => {
    const fact = coinchesFact([laid(2, 'romain', true), laid(5, 'viv', false), laid(7, 'romain', true)], name)
    expect(fact.value).toBe('2 gagnées sur 3')
    expect(fact.details).toEqual(['Romain donne 2 (gagnée), Viv donne 5 (perdue), Romain donne 7 (gagnée)'])
  })

  it('sets the surcoinches and the desperate coinches apart, out of the count', () => {
    const fact = coinchesFact(
      [
        laid(2, 'romain', true),
        laid(5, 'viv', false),
        laid(5, 'benel', true, { kind: 'surcoinche' }),
        laid(8, 'roux', true, { desperate: true }),
      ],
      name,
    )
    expect(fact.value).toBe('1 gagnée sur 2')
    expect(fact.details).toEqual([
      'Romain donne 2 (gagnée), Viv donne 5 (perdue)',
      'Surcoinche : Benel donne 5 (gagnée)',
      'De désespoir, à part : Roux donne 8',
    ])
  })

  it('says « aucune » when no coinche counts, and still tells the desperate one', () => {
    expect(coinchesFact([], name)).toEqual({ value: 'aucune', details: [] })
    const fact = coinchesFact([laid(8, 'roux', false, { desperate: true })], name)
    expect(fact).toEqual({ value: 'aucune', details: ['De désespoir, à part : Roux donne 8'] })
  })

  it('writes the singular for one coinche, won or not', () => {
    expect(coinchesFact([laid(1, 'viv', false)], name).value).toBe('0 gagnée sur 1')
    expect(coinchesFact([laid(1, 'viv', true)], name).value).toBe('1 gagnée sur 1')
  })
})

describe('the « Plus grosse donne » card of a game', () => {
  it('names the defence when the taker fell, and says the contract surcoinched', () => {
    const fact = biggestDealFact(
      { dealNumber: 9, points: 560, team: 0, taker: 'benel', multiplier: 4, fell: true },
      teamName,
      name,
    )
    expect(fact.value).toBe('560 points · donne 9')
    expect(fact.details).toEqual(['Pour Romain & Viv : chute du contrat surcoinché de Benel'])
  })

  it("names the taker's team when the contract was made, coinched or not", () => {
    const made = { dealNumber: 5, points: 220, team: 1 as const, taker: 'benel', fell: false }
    expect(biggestDealFact({ ...made, multiplier: 2 }, teamName, name).details).toEqual([
      'Pour Benel & Roux : contrat coinché de Benel réussi',
    ])
    expect(biggestDealFact({ ...made, multiplier: 1 }, teamName, name).details).toEqual([
      'Pour Benel & Roux : contrat de Benel réussi',
    ])
  })

  it('writes a dash before any deal is played', () => {
    expect(biggestDealFact(null, teamName, name)).toEqual({ value: '—', details: [] })
  })
})
