/**
 * The pictured decks (docs/DECOR.md): every card a picture, `public/cards/<deck>/`, named
 * `<rank>-<suit>.webp` (`king-hearts.webp`, `7-spades.webp`). The Classic deck has none:
 * the app draws its cards, the French portrait for the court cards. The Arcade deck's
 * cards are SVG documents the app draws in pixels (`arcadeDeck.ts`).
 *
 * The pictures are cut to the card (their own drawn outline removed) and padded to its
 * proportions with the deck's own paper colour, which the card takes as its background.
 */
import { type Card, DECK, type Rank, type Suit, rankOf, suitOf } from '../game/cards'
import type { DeckId } from './catalog'
import { svgUri } from './arcadeArt'
import { arcadeCardSvg } from './arcadeDeck'
import { asset } from './pictures'
import { preloadPictures } from './preload'

const RANK_FILE: Record<Rank, string> = {
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'jack',
  Q: 'queen',
  K: 'king',
  A: 'ace',
}
const SUIT_FILE: Record<Suit, string> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }

/** The paper of each pictured deck: the card's background, the same as the pictures'. */
export const DECK_PAPER: Partial<Record<DeckId, string>> = { presidentiel: '#f8f0e4', canopee: '#ffefd2' }

/** The file of a card in a deck, under `public/`; null in the Classic deck, which the app draws. */
function deckFile(deck: DeckId, card: Card): string | null {
  if (!DECK_PAPER[deck]) return null
  return `cards/${deck}/${RANK_FILE[rankOf(card)]}-${SUIT_FILE[suitOf(card)]}.webp`
}

const isCourt = (card: Card) => ['J', 'Q', 'K'].includes(rankOf(card))

/**
 * The picture of a card in a deck; null in the Classic deck, which the app draws. As a
 * `thumbnail`, a court card keeps its picture; a pip card, whose small indices would not
 * read, has none in a pictured deck (the app draws it large on the deck's paper) and its
 * thumbnail of pixels in the Arcade deck.
 */
export function deckImage(deck: DeckId, card: Card, thumbnail = false): string | null {
  const small = thumbnail && !isCourt(card)
  if (deck === 'arcade') return svgUri(arcadeCardSvg(card, small))
  const file = small ? null : deckFile(deck, card)
  return file && asset(file)
}

/**
 * Loads and decodes a deck's 32 pictures as soon as it is chosen, once: without it, a card
 * dealt or played would stay blank for a moment. A deck never chosen loads nothing.
 */
export function preloadDeck(deck: DeckId): void {
  if (!DECK_PAPER[deck]) return
  void preloadPictures(DECK.map((card) => deckFile(deck, card)!))
}
