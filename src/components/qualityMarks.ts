/** How a card's quality is marked, as on a chess site: its symbol and its colour. */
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
