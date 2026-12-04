/**
 * The pictured decks (docs/DECOR.md): every card a picture, `public/cards/<deck>/`, named
 * `<rank>-<suit>.webp` (`king-hearts.webp`, `7-spades.webp`). The Classic deck has none:
 * the app draws its cards, the French portrait for the court cards.
 *
 * The pictures are cut to the card (their own drawn outline removed) and padded to its
 * proportions with the deck's own paper colour, which the card takes as its background.
 */
import { type Card, DECK, type Rank, type Suit, rankOf, suitOf } from '../game/cards'
import type { DeckId } from './catalog'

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
export const DECK_PAPER: Partial<Record<DeckId, string>> = { presidentiel: '#f8f0e4' }

/** The picture of a card in a deck; null in the Classic deck, which the app draws. */
export function deckImage(deck: DeckId, card: Card): string | null {
  if (!DECK_PAPER[deck]) return null
  return `${import.meta.env.BASE_URL}cards/${deck}/${RANK_FILE[rankOf(card)]}-${SUIT_FILE[suitOf(card)]}.webp`
}

/** Kept in memory once decoded: an image let go would have to be decoded again. */
const decoded = new Map<DeckId, HTMLImageElement[]>()

/**
 * Loads and decodes a deck's 32 pictures as soon as it is chosen, once: without it, a card
 * dealt or played would stay blank for a moment. A deck never chosen loads nothing.
 */
export function preloadDeck(deck: DeckId): void {
  if (!DECK_PAPER[deck] || decoded.has(deck)) return
  decoded.set(
    deck,
    DECK.map((card) => {
      const img = new Image()
      img.src = deckImage(deck, card)!
      // A failed preload stops nothing: the card loads when it shows.
      img.decode().catch(() => {})
      return img
    }),
  )
}
