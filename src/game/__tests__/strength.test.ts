import { describe, expect, it } from 'vitest'
import type { Card } from '../cards'
import {
  PANACHE_MIN_TAKES,
  SCALE,
  bandOf,
  handStrength,
  groupHabit,
  isMeasured,
  panacheBySituation,
  panacheOf,
} from '../strength'

describe('force de main', () => {
  // Les mains font huit cartes : une main courte inventerait des chicanes.
  it('compte un point par atout', () => {
    // 3 piques, et au moins une carte dans chaque autre couleur
    const hand: Card[] = ['7s', '8s', '10s', '7h', '8h', '7d', '8d', '7c']
    expect(handStrength(hand, 's')).toBe(3)
  })

  it("ajoute le valet et le 9 d'atout", () => {
    const hand: Card[] = ['Js', '9s', '10s', '7h', '8h', '7d', '8d', '7c']
    expect(handStrength(hand, 's')).toBe(3 + SCALE.trumpJack + SCALE.trumpNine)
  })

  it("compte les as extérieurs, pas celui d'atout", () => {
    const hand: Card[] = ['As', '7s', 'Ah', '8h', 'Ad', '8d', '7c', '8c']
    expect(handStrength(hand, 's')).toBe(2 + 2 * SCALE.sideAce)
  })

  it('récompense le cinquième atout et au-delà', () => {
    const five: Card[] = ['7s', '8s', '10s', 'Qs', 'Ks', '7h', '7d', '7c']
    expect(handStrength(five, 's')).toBe(5 + SCALE.extraTrump)
    const six: Card[] = ['7s', '8s', '10s', 'Qs', 'Ks', 'As', '7h', '7d']
    // 6 atouts, deux au-delà du quatrième, et le trèfle absent
    expect(handStrength(six, 's')).toBe(6 + 2 * SCALE.extraTrump + SCALE.void)
  })

  it('compte les chicanes, hors atout', () => {
    // Pas un seul trèfle
    const hand: Card[] = ['7s', '8s', '10s', '7h', '8h', '9h', '7d', '8d']
    expect(handStrength(hand, 's')).toBe(3 + SCALE.void)
  })

  it('une main sans atout défini ne vaut rien', () => {
    // Sans-atout et tout-atout : le barème ne s'applique pas
    expect(handStrength(['As', 'Ah', '7d', '8c', '9s', '10h', 'Jd', 'Qc'], null)).toBe(0)
  })

  it('cas complet : 5 atouts avec valet et 9, un as extérieur, une chicane', () => {
    const hand: Card[] = ['Js', '9s', 'As', '10s', '7s', 'Ah', '8h', 'Kd']
    // 5 atouts + valet 3 + neuf 2 + as extérieur 2 + 5e atout 1 + chicane trèfle 2
    expect(handStrength(hand, 's')).toBe(5 + 3 + 2 + 2 + 1 + 2)
  })
})

describe('habitude du groupe', () => {
  // Forces 9, 10 et 11 tombent dans la même bande : 9/3 = 10/3 = 11/3 = 3
  const takes = [
    { player: 'benel', strength: 9, value: 80, made: true, situation: 'opening' as const },
    { player: 'viv', strength: 10, value: 100, made: true, situation: 'opening' as const },
    { player: 'romain', strength: 11, value: 90, made: false, situation: 'opening' as const },
    { player: 'roux', strength: 10, value: 140, made: false, situation: 'opening' as const },
  ]

  it('regroupe les forces voisines dans une même bande', () => {
    expect(bandOf(9)).toBe(bandOf(11))
    expect(bandOf(9)).not.toBe(bandOf(12))
  })

  it('prend la médiane par bande', () => {
    expect(groupHabit(takes).get(bandOf(10))).toBe(95)
  })

  it('exclut le joueur mesuré de sa propre référence', () => {
    // Sans Roux, le groupe annonce 90 : lui annonce 140, donc +50
    expect(panacheOf('roux', takes)).toEqual({ value: 50, takes: 1, made: 0 })
    // Sans Benel, le groupe annonce 100 : lui annonce 80, donc −20
    expect(panacheOf('benel', takes)).toEqual({ value: -20, takes: 1, made: 1 })
  })

  it('reste indéfini sans prise, ou sans référence comparable', () => {
    expect(panacheOf('inconnu', takes)).toEqual({ value: null, takes: 0, made: 0 })
    expect(
      panacheOf('alone', [{ player: 'alone', strength: 3, value: 160, made: true, situation: 'opening' }]),
    ).toEqual({ value: null, takes: 0, made: 0 })
  })
})

describe('two panaches: at the opening and in support', () => {
  const take = (player: string, value: number, situation: 'opening' | 'support', strength = 10) => ({
    player,
    strength,
    value,
    made: true,
    situation,
  })

  it('compares each take with the others in the same situation only', () => {
    const takes = [
      take('roux', 40, 'opening'),
      take('viv', 20, 'opening'),
      take('roux', 10, 'support'),
      take('viv', 0, 'support'),
      take('benel', 30, 'support'),
    ]
    const roux = panacheBySituation('roux', takes)
    // At the opening the others (Viv) say 20 above the floor: Roux says 40, so +20.
    expect(roux.opening).toEqual({ value: 20, takes: 1, made: 1 })
    // In support the others say 0 and 30, median 15: Roux says 10, so −5.
    expect(roux.support).toEqual({ value: -5, takes: 1, made: 1 })
  })

  it('is measured from ten compared takes on', () => {
    expect(PANACHE_MIN_TAKES).toBe(10)
    expect(isMeasured({ value: 3, takes: 9, made: 5 })).toBe(false)
    expect(isMeasured({ value: 3, takes: 10, made: 5 })).toBe(true)
    expect(isMeasured({ value: null, takes: 0, made: 0 })).toBe(false)
  })
})
