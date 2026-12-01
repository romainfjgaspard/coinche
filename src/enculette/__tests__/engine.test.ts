import { describe, expect, it } from 'vitest'
import type { Card } from '../../game/cards'
import {
  CAPOT_PENALTY,
  DECK24,
  type DealState,
  IllegalPlay,
  type Seating3,
  applyPlayed,
  currentPlayer,
  dealHands,
  isDealOver,
  isGameOver,
  newDeal,
  nextDealer,
  play,
  playable,
  scoreDeal,
  shuffled,
  winnersOf,
} from '../engine'

// Romain donne : Benel entame, puis Viv, puis Romain.
const SEATING: Seating3 = ['romain', 'benel', 'viv']
const start = (): DealState => newDeal(SEATING, 'romain')

/** Joue une suite de cartes sans vérifier les mains : l'ordre suit le tour de table. */
const playAll = (s: DealState, cards: Card[]): DealState =>
  cards.reduce((st, c) => applyPlayed(st, currentPlayer(st)!, c), s)

describe('le paquet et la donne', () => {
  it('compte 24 cartes, sans 7 ni 8', () => {
    expect(DECK24).toHaveLength(24)
    expect(DECK24.some((c) => c.startsWith('7') || c.startsWith('8'))).toBe(false)
    expect(new Set(shuffled(() => 0.5))).toEqual(new Set(DECK24))
  })

  it('distribue 3-2-3 en commençant à gauche du donneur', () => {
    const hands = dealHands(DECK24, 'romain', SEATING)
    expect(hands.benel).toEqual([...DECK24.slice(0, 3), ...DECK24.slice(9, 11), ...DECK24.slice(15, 18)])
    expect(Object.values(hands).every((h) => h.length === 8)).toBe(true)
    expect(new Set(Object.values(hands).flat())).toEqual(new Set(DECK24))
  })

  it('fait tourner la donne et l’entame vers la gauche', () => {
    expect(start().firstLeader).toBe('benel')
    expect(nextDealer('viv', SEATING)).toBe('romain')
  })
})

describe('le sans-atout, puis la première coupe', () => {
  it('oblige à fournir tant qu’on le peut', () => {
    const s = playAll(start(), ['Ah'])
    expect(playable(s, ['10h', 'Ks', '9d'])).toEqual(['10h'])
  })

  it('laisse jouer n’importe quoi à qui ne peut pas fournir, et sa couleur devient l’atout', () => {
    let s = playAll(start(), ['Ah'])
    expect(playable(s, ['Ks', '9d'])).toEqual(['Ks', '9d'])
    s = applyPlayed(s, 'viv', '9d')
    expect(s.trump).toBe('d')
  })

  it('donne le pli à la carte qui fixe l’atout, sauf surcoupe', () => {
    const s = playAll(start(), ['Ah', '9d', '10h'])
    expect(s.trump).toBe('d')
    expect(s.completed[0].winner).toBe('viv')
  })

  it('oblige le suivant qui ne peut pas fournir à surcouper', () => {
    const s = playAll(start(), ['Ah', '9d'])
    // Romain n'a pas de cœur : il doit monter sur le 9 de carreau (valet), pas sous-couper.
    expect(playable(s, ['Jd', 'Ad', 'Ks'])).toEqual(['Jd'])
    expect(playAll(s, ['Jd']).completed[0].winner).toBe('romain')
  })

  it('reste sans atout tant que tout le monde fournit : le plus fort de la couleur gagne', () => {
    const s = playAll(start(), ['Kh', 'Ah', '10h'])
    expect(s.trump).toBeNull()
    expect(s.completed[0].winner).toBe('viv')
  })

  it('oblige à monter à l’atout quand l’atout est demandé, et à couper ensuite', () => {
    // Pli 1 : Viv coupe à carreau et gagne ; elle entame atout.
    let s = playAll(start(), ['Ah', '9d', '10h'])
    s = playAll(s, ['Qd'])
    expect(currentPlayer(s)).toBe('romain')
    expect(playable(s, ['Kd', 'Jd', 'As'])).toEqual(['Kd', 'Jd'])
    s = playAll(s, ['Jd'])
    // Benel n'a plus d'atout plus fort : il fournit quand même un atout.
    expect(playable(s, ['Ad', 'Ks'])).toEqual(['Ad'])
    // Sans atout en main, il joue ce qu'il veut.
    expect(playable(playAll(start(), ['Ah', '9d']), ['Ks', 'Qc'])).toEqual(['Ks', 'Qc'])
  })

  it('refuse un coup interdit ou hors tour', () => {
    const s = playAll(start(), ['Ah'])
    expect(() => play(s, 'viv', 'Ks', ['10h', 'Ks'])).toThrow(IllegalPlay)
    expect(() => play(s, 'romain', '10h', ['10h'])).toThrow(IllegalPlay)
  })
})

describe('le décompte', () => {
  /** Huit plis où Benel entame et chacun fournit : le plus fort gagne. */
  const tricks = (cards: Card[][]): DealState => cards.reduce((s, t) => playAll(s, t), start())

  it('compte sans atout si personne n’a coupé : 130 points', () => {
    // Quatre couleurs × deux plis : A/10/R puis D/V/9, toujours dans le même ordre.
    const s = tricks([
      ['As', '10s', 'Ks'],
      ['Qs', 'Js', '9s'],
      ['Ah', '10h', 'Kh'],
      ['Qh', 'Jh', '9h'],
      ['Ad', '10d', 'Kd'],
      ['Qd', 'Jd', '9d'],
      ['Ac', '10c', 'Kc'],
      ['Qc', 'Jc', '9c'],
    ])
    expect(isDealOver(s)).toBe(true)
    const r = scoreDeal(s)
    expect(r.trump).toBeNull()
    // Benel gagne tout : c'est un capot.
    expect(r.capot).toBe('benel')
    expect(Object.values(r.cardPoints).reduce((a, b) => a + b, 0)).toBe(130)
    expect(r.points).toEqual({ romain: CAPOT_PENALTY, benel: 0, viv: CAPOT_PENALTY })
  })

  it('compte tout à l’atout final, plis d’avant la coupe compris : 162 points', () => {
    const s = tricks([
      // Pli 1 sans atout : Benel le gagne avec le valet de carreau dedans (2 points sans atout, 20 à l'atout).
      ['Ad', 'Jd', 'Kd'],
      // Pli 2 : Viv ne peut pas fournir pique, elle coupe à carreau : l'atout est carreau.
      ['As', '9d', 'Ks'],
      // La suite, Viv entame.
      ['Qd', '10d', 'Qs'],
      ['10s', 'Js', '9s'],
      ['Ah', '10h', 'Kh'],
      ['Qh', 'Jh', '9h'],
      ['Ac', '10c', 'Kc'],
      ['Qc', 'Jc', '9c'],
    ])
    const r = scoreDeal(s)
    expect(r.trump).toBe('d')
    expect(Object.values(r.cardPoints).reduce((a, b) => a + b, 0)).toBe(162)
    expect(r.capot).toBeNull()
    expect(r.points).toEqual(r.cardPoints)
    // Pli 1 pour Benel à l'atout final : A 11 + V 20 + R 4.
    expect(s.completed[0].winner).toBe('benel')
    expect(r.cardPoints.benel).toBeGreaterThanOrEqual(35)
  })
})

describe('la partie', () => {
  it('s’arrête quand quelqu’un dépasse la limite ; le moins de points gagne', () => {
    expect(isGameOver({ romain: 500, benel: 200, viv: 300 }, 500)).toBe(false)
    expect(isGameOver({ romain: 510, benel: 200, viv: 300 }, 500)).toBe(true)
    expect(winnersOf({ romain: 510, benel: 200, viv: 300 })).toEqual(['benel'])
  })

  it('partage la victoire à égalité', () => {
    expect(winnersOf({ romain: 510, benel: 200, viv: 200 })).toEqual(['benel', 'viv'])
  })
})

describe('des donnes au hasard', () => {
  /** Un hasard reproductible. */
  const rng = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31
    return seed / 2 ** 31
  }

  it('se jouent toujours jusqu’au bout, avec 162 points (130 sans coupe, 100 sur un capot)', () => {
    const random = rng(42)
    for (let n = 0; n < 500; n++) {
      const hands = dealHands(shuffled(random), 'romain', SEATING)
      let s = start()
      while (!isDealOver(s)) {
        const p = currentPlayer(s)!
        const options = playable(s, hands[p])
        expect(options.length).toBeGreaterThan(0)
        const card = options[Math.floor(random() * options.length)]
        s = play(s, p, card, hands[p])
        hands[p] = hands[p].filter((c) => c !== card)
      }
      const r = scoreDeal(s)
      const total = Object.values(r.points).reduce((a, b) => a + b, 0)
      expect(r.capot ? total === 2 * CAPOT_PENALTY : total === (r.trump ? 162 : 130)).toBe(true)
    }
  })
})
