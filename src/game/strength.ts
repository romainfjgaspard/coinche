/**
 * Force d'une main au moment de l'enchère — le barème validé le 23/09.
 *
 * Elle ne sert pas à jouer : elle sert à mesurer le panache, c'est-à-dire l'écart
 * entre ce qu'un joueur annonce et ce que le groupe annonce habituellement avec
 * une main comparable.
 */
import { type Card, SUITS, type Suit, rankOf, suitOf } from './cards'
import type { Situation } from './statsBids'

export const SCALE = {
  trump: 1,
  trumpJack: 3,
  trumpNine: 2,
  sideAce: 2,
  /** Par atout au-delà du quatrième */
  extraTrump: 1,
  void: 2,
} as const

export function handStrength(hand: Card[], trump: Suit | null): number {
  if (trump === null) return 0
  const trumps = hand.filter((c) => suitOf(c) === trump)

  let strength = trumps.length * SCALE.trump
  if (trumps.some((c) => rankOf(c) === 'J')) strength += SCALE.trumpJack
  if (trumps.some((c) => rankOf(c) === '9')) strength += SCALE.trumpNine
  strength += hand.filter((c) => rankOf(c) === 'A' && suitOf(c) !== trump).length * SCALE.sideAce
  if (trumps.length > 4) strength += (trumps.length - 4) * SCALE.extraTrump

  // Chicane : une couleur, hors atout, dont on n'a aucune carte
  const voids = SUITS.filter((s) => s !== trump && !hand.some((c) => suitOf(c) === s))
  strength += voids.length * SCALE.void

  return strength
}

/**
 * Les forces sont regroupées par bandes de trois points.
 *
 * À force exacte, chaque joueur se retrouverait souvent seul dans son groupe : la
 * médiane vaudrait sa propre annonce, et le panache serait nul pour tout le monde.
 */
export const BAND_WIDTH = 3
export const bandOf = (strength: number): number => Math.floor(strength / BAND_WIDTH)

export interface TakeStrength {
  player: string
  strength: number
  /** What he announced above the floor (see `takesWithStrength`) */
  value: number
  made: boolean
  /** At the opening or in support (`takeSituation`): each is compared within its own */
  situation: Situation
}

const median = (values: number[]): number => {
  const v = [...values].sort((a, b) => a - b)
  const m = v.length
  return m % 2 ? v[(m - 1) / 2] : (v[m / 2 - 1] + v[m / 2]) / 2
}

/** Ce que le groupe annonce habituellement, par bande de force. */
export function groupHabit(takes: TakeStrength[]): Map<number, number> {
  const byBand = new Map<number, number[]>()
  for (const p of takes) {
    const b = bandOf(p.strength)
    const list = byBand.get(b) ?? []
    list.push(p.value)
    byBand.set(b, list)
  }
  const out = new Map<number, number>()
  for (const [bandIndex, values] of byBand) out.set(bandIndex, median(values))
  return out
}

/**
 * A panache: the mean gap (`value`, null without any compared take), over `takes`, his
 * takes that found a reference in their band, of which `made` were made.
 */
export interface Panache {
  value: number | null
  takes: number
  made: number
}

/** Under this many compared takes, a panache says « pas assez de prises ». */
export const PANACHE_MIN_TAKES = 10

export const isMeasured = (p: Panache): boolean => p.value !== null && p.takes >= PANACHE_MIN_TAKES

/**
 * A player's panache over a pool of comparable takes: the mean gap between what he
 * announces above the floor and what **the others** announce above the floor with a hand
 * of the same band. Positive: more daring than them.
 *
 * The habit is computed without him: compared with himself, everybody would be at zero.
 */
export function panacheOf(player: string, takes: TakeStrength[]): Panache {
  const habit = groupHabit(takes.filter((p) => p.player !== player))
  const compared = takes
    .filter((p) => p.player === player)
    .flatMap((p) => {
      const ref = habit.get(bandOf(p.strength))
      return ref === undefined ? [] : [{ gap: p.value - ref, made: p.made }]
    })
  if (compared.length === 0) return { value: null, takes: 0, made: 0 }
  const mean = compared.reduce((s, c) => s + c.gap, 0) / compared.length
  return {
    value: Math.round(mean * 10) / 10,
    takes: compared.length,
    made: compared.filter((c) => c.made).length,
  }
}

/**
 * The two panaches of a player: at the opening (a hand alone) and in support (what he adds
 * above his partner), each one against the group in the same situation.
 */
export const panacheBySituation = (player: string, takes: TakeStrength[]): Record<Situation, Panache> => ({
  opening: panacheOf(
    player,
    takes.filter((t) => t.situation === 'opening'),
  ),
  support: panacheOf(
    player,
    takes.filter((t) => t.situation === 'support'),
  ),
})
