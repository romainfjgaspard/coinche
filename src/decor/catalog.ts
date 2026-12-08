/**
 * The decor of a table: five settings that combine freely (docs/DECOR.md).
 *
 * - the ambiance sets the whole theme of the game, and the surface of the table;
 * - the felt is laid on the table in the ambiances that have one (Classic and Poker);
 * - the edge runs around that felt: a wood, a quilted leather, brass, or none;
 * - the deck draws the faces of the cards, all 32 of them;
 * - the back is printed on every card seen from behind.
 *
 * Pure: the catalogue, and how a decor read from anywhere (an address, a document written
 * by an older or newer screen) becomes a decor that can be shown. Ids are short and stable,
 * `^[a-z0-9-]{1,24}$`, because they are stored; labels are what players read.
 */

export type AmbianceId =
  'classic' | 'poker' | 'foyer' | 'grandma' | 'neon' | 'guinguette' | 'chalet' | 'jungle'
export type FeltId =
  | 'green'
  | 'burgundy'
  | 'midnight'
  | 'black-gold'
  | 'bar-green'
  | 'bar-burgundy'
  | 'bar-blue'
  | 'bar-black'
  | 'glucksmann'
  | 'melenchon'
  | 'antifascisti'
  | 'antifa-poster'
export type BackId =
  | 'matching'
  | 'red-lattice'
  | 'blue-lattice'
  | 'art-deco'
  | 'table-name'
  | 'glucksmann'
  | 'melenchon'
  | 'antifascisti'
  | 'marianne'
  | 'canopee'
export type DeckId = 'classic' | 'presidentiel' | 'canopee' | 'arcade'
export type EdgeId = 'walnut' | 'oak' | 'black-leather' | 'burgundy-leather' | 'brass' | 'none'
/**
 * The backs an ambiance has for itself, shown by "matching the ambiance": they are never
 * chosen apart, so they are not in `BACKS`.
 */
export const AMBIANCE_BACKS = ['casino', 'coaster', 'arcade', 'foliage'] as const
export type AmbianceBackId = (typeof AMBIANCE_BACKS)[number]
/** Every back a card can show: one of the catalogue, or an ambiance's own. */
export type DrawnBackId = BackId | AmbianceBackId
/**
 * The rails an ambiance that is its own surface has for itself (the Jungle's bamboo): they
 * are never chosen apart, so they are not in `EDGES`.
 */
export const AMBIANCE_EDGES = ['bamboo'] as const
export type AmbianceEdgeId = (typeof AMBIANCE_EDGES)[number]
/** Every edge a table can show: one of the catalogue, or an ambiance's own rail. */
export type ShownEdgeId = EdgeId | AmbianceEdgeId

export interface Ambiance {
  id: AmbianceId
  label: string
  /** Classic and Poker lay the chosen felt; the others are their own surface. */
  hasFelt: boolean
  /** The back "matching the ambiance"; null while the ambiance's own is not drawn yet. */
  ownBack: DrawnBackId | null
  /** The edge around its felt while the table has chosen none; null without a felt. */
  ownEdge: EdgeId | null
  /**
   * The rail around an ambiance that is its own surface, whatever edge the table has
   * chosen: the Jungle's bamboo; null for the others (today's plain rim, or none).
   */
  surfaceEdge: AmbianceEdgeId | null
  /** The deck the table goes back to when it chooses this ambiance (Romain, 08/12/2026). */
  ownDeck: DeckId
  /**
   * Drawn: its theme, surface and objects exist. Only these are offered and shown; the
   * others stay in the catalogue, and a decor naming one shows as Classic.
   */
  drawn: boolean
}

export interface Felt {
  id: FeltId
  label: string
  /** The fun ones, apart from the plain cloths and the printed bar mats. */
  fun: boolean
}

export interface Back {
  id: BackId
  label: string
  fun: boolean
}

export interface Edge {
  id: EdgeId
  label: string
}

export interface Deck {
  id: DeckId
  label: string
  /**
   * The back "matching" shows with this deck wherever it is not the ambiance's own deck
   * (`matchingBack`); null: the ambiance's. The Arcade deck's is its ambiance's back,
   * never chosen apart.
   */
  ownBack: DrawnBackId | null
}

export const AMBIANCES: readonly Ambiance[] = [
  {
    id: 'classic',
    label: 'Classique',
    hasFelt: true,
    ownBack: 'red-lattice',
    ownEdge: 'walnut',
    surfaceEdge: null,
    ownDeck: 'classic',
    drawn: true,
  },
  {
    id: 'poker',
    label: 'Poker',
    hasFelt: true,
    ownBack: 'casino',
    ownEdge: 'black-leather',
    surfaceEdge: null,
    ownDeck: 'classic',
    drawn: true,
  },
  {
    id: 'foyer',
    label: 'Foyer',
    hasFelt: false,
    ownBack: 'coaster',
    ownEdge: null,
    surfaceEdge: null,
    ownDeck: 'classic',
    drawn: true,
  },
  {
    id: 'grandma',
    label: 'Chez mamie',
    hasFelt: false,
    ownBack: null,
    ownEdge: null,
    surfaceEdge: null,
    ownDeck: 'classic',
    drawn: false,
  },
  {
    id: 'neon',
    label: 'Arcade',
    hasFelt: false,
    ownBack: 'arcade',
    ownEdge: null,
    surfaceEdge: null,
    ownDeck: 'arcade',
    drawn: true,
  },
  {
    id: 'guinguette',
    label: 'Guinguette',
    hasFelt: false,
    ownBack: null,
    ownEdge: null,
    surfaceEdge: null,
    ownDeck: 'classic',
    drawn: false,
  },
  {
    id: 'chalet',
    label: 'Chalet',
    hasFelt: false,
    ownBack: null,
    ownEdge: null,
    surfaceEdge: null,
    ownDeck: 'classic',
    drawn: false,
  },
  {
    id: 'jungle',
    label: 'Jungle',
    hasFelt: false,
    ownBack: 'foliage',
    ownEdge: null,
    surfaceEdge: 'bamboo',
    ownDeck: 'canopee',
    drawn: true,
  },
]

export const FELTS: readonly Felt[] = [
  { id: 'green', label: 'Vert', fun: false },
  { id: 'burgundy', label: 'Bordeaux', fun: false },
  { id: 'midnight', label: 'Bleu nuit', fun: false },
  { id: 'black-gold', label: 'Noir et or', fun: false },
  { id: 'bar-green', label: 'Bar vert', fun: false },
  { id: 'bar-burgundy', label: 'Bar bordeaux', fun: false },
  { id: 'bar-blue', label: 'Bar bleu', fun: false },
  { id: 'bar-black', label: 'Bar noir', fun: false },
  { id: 'glucksmann', label: 'Glucksmann', fun: true },
  { id: 'melenchon', label: 'Mélenchon', fun: true },
  { id: 'antifascisti', label: 'Siamo tutti antifascisti', fun: true },
  { id: 'antifa-poster', label: 'Affiche antifasciste', fun: true },
]

/**
 * The edges around the felt, laid by the app (`edgeLooks.ts`): a varnished walnut, a pale
 * oak, two quilted leathers, a thin brass frame on dark wood, or the felt to its very end.
 */
export const EDGES: readonly Edge[] = [
  { id: 'walnut', label: 'Bois verni' },
  { id: 'oak', label: 'Bois clair' },
  { id: 'black-leather', label: 'Cuir noir matelassé' },
  { id: 'burgundy-leather', label: 'Cuir bordeaux matelassé' },
  { id: 'brass', label: 'Laiton' },
  { id: 'none', label: 'Sans bord' },
]

export const BACKS: readonly Back[] = [
  { id: 'matching', label: 'Assorti', fun: false },
  { id: 'red-lattice', label: 'Treillis rouge', fun: false },
  { id: 'blue-lattice', label: 'Treillis bleu', fun: false },
  { id: 'art-deco', label: 'Rosace art déco', fun: false },
  { id: 'table-name', label: 'Au nom de la table', fun: true },
  { id: 'glucksmann', label: 'Glucksmann', fun: true },
  { id: 'melenchon', label: 'Mélenchon', fun: true },
  { id: 'antifascisti', label: 'Siamo tutti antifascisti', fun: true },
  { id: 'marianne', label: 'Marianne', fun: true },
  { id: 'canopee', label: 'Canopée', fun: true },
]

/**
 * The decks: Classic is drawn by the app (the French portrait for the court cards), and so
 * is Arcade, in pixels (`arcadeDeck.ts`); Présidentiel and Canopée are 32 pictures each,
 * `public/cards/<deck>/`, loaded only when chosen.
 */
export const DECKS: readonly Deck[] = [
  { id: 'classic', label: 'Classique', ownBack: null },
  { id: 'presidentiel', label: 'Présidentiel', ownBack: 'marianne' },
  { id: 'canopee', label: 'Canopée', ownBack: 'canopee' },
  { id: 'arcade', label: 'Arcade', ownBack: 'arcade' },
]

/** A decor as chosen by the table. */
export interface Decor {
  ambiance: AmbianceId
  felt: FeltId
  /** The edge chosen by the table; null while none is: each ambiance then shows its own. */
  edge: EdgeId | null
  deck: DeckId
  back: BackId
}

/**
 * Today's table: Classic, the green felt, the ambiance's own edge (the walnut), the
 * Classic deck, the back matching the ambiance (the red lattice).
 */
export const CLASSIC_DECOR: Readonly<Decor> = {
  ambiance: 'classic',
  felt: 'green',
  edge: null,
  deck: 'classic',
  back: 'matching',
}

/** What the screen draws. */
export interface ShownDecor {
  /** The choice, cleaned: each unknown id replaced, the felt kept even where it lays nothing. */
  choice: Decor
  ambiance: AmbianceId
  /** The felt laid on the table; null in an ambiance that is its own surface. */
  felt: FeltId | null
  /**
   * The edge around the felt: the chosen one, or the ambiance's own; in an ambiance that is
   * its own surface, its own rail (the Jungle's bamboo), or null.
   */
  edge: ShownEdgeId | null
  deck: DeckId
  /**
   * The back of the cards: "matching" follows the last deck chosen, showing that deck's own
   * back once it is not the ambiance's own deck, and the ambiance's own back otherwise (and
   * with a deck that has none). `matching` left while neither has a drawn back.
   */
  back: DrawnBackId
}

export const ambianceOf = (id: AmbianceId): Ambiance => AMBIANCES.find((a) => a.id === id)!
export const deckOf = (id: DeckId): Deck => DECKS.find((d) => d.id === id)!
export const edgeOf = (id: EdgeId): Edge => EDGES.find((e) => e.id === id)!

const known = <T extends string>(list: readonly { id: T }[], value: unknown): T | null =>
  list.find((x) => x.id === value)?.id ?? null

/**
 * The back "matching" shows: the deck's own once the deck is not the ambiance's own one (a
 * deck chosen after the ambiance), else the ambiance's own (see `ShownDecor`).
 */
export const matchingBack = (a: Ambiance, deck: Deck): DrawnBackId | 'matching' =>
  (deck.id === a.ownDeck ? (a.ownBack ?? deck.ownBack) : (deck.ownBack ?? a.ownBack)) ?? 'matching'

/**
 * A decor read from anywhere, made showable: an unknown id (a screen older than the
 * catalogue, a typo in an address) falls back to Classic's, and so does an ambiance not
 * drawn yet; the felt is kept in an ambiance without one, so that it comes back on
 * leaving it. A decor written before the decks existed has the Classic deck;
 * one without an edge, or with an unknown one, shows the ambiance's own edge. An ambiance
 * that is its own surface keeps its own rail, whatever the edge chosen.
 */
export function resolveDecor(raw: unknown): ShownDecor {
  const fields = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const ambiance =
    known(
      AMBIANCES.filter((a) => a.drawn),
      fields.ambiance,
    ) ?? CLASSIC_DECOR.ambiance
  const felt = known(FELTS, fields.felt) ?? CLASSIC_DECOR.felt
  const edge = known(EDGES, fields.edge)
  const deck = known(DECKS, fields.deck) ?? CLASSIC_DECOR.deck
  const back = known(BACKS, fields.back) ?? CLASSIC_DECOR.back
  const a = ambianceOf(ambiance)
  return {
    choice: { ambiance, felt, edge, deck, back },
    ambiance,
    felt: a.hasFelt ? felt : null,
    edge: a.hasFelt ? (edge ?? a.ownEdge) : a.surfaceEdge,
    deck,
    back: back === 'matching' ? matchingBack(a, deckOf(deck)) : back,
  }
}
