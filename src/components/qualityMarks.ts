/**
 * How the quality of the cards is written: the symbol and the colour of each quality, as on a
 * chess site, and the points of odds lost per card.
 */
import type { Quality } from '../game/cardAnalysis'

export const QUALITY_SYMBOL: Readonly<Record<Quality, string>> = {
  best: '!',
  good: '✓',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
  forced: '—',
}

export const QUALITY_COLOR: Readonly<Record<Quality, string>> = {
  best: '#52a884',
  good: '#8fbf7a',
  inaccuracy: '#e8c86a',
  mistake: '#e0876a',
  blunder: '#e05a48',
  forced: '#6b7f75',
}

/** Points of odds lost per card, to one decimal, as written in French. */
export const lossText = (points: number): string => points.toFixed(1).replace('.', ',')
