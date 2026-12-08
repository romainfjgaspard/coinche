/**
 * The table's shared decor (docs/DECOR.md): one document per game (`decor/current`),
 * written by any seated player, read by the four screens. Pure: what a choice writes, and
 * what the others are told when it arrives.
 *
 * A record holds the ids and who chose (`by`, a player's id); the time (`at`) is the
 * server's. The edge is written once a player has chosen one: until then each ambiance
 * shows its own. The ids are checked by pattern in the rules, never by list: a felt added
 * later needs no new rules, and an id a screen does not know shows as Classic there.
 */
import type { PlayerId } from '../game/players'
import {
  AMBIANCES,
  type AmbianceEdgeId,
  type AmbianceId,
  BACKS,
  type BackId,
  DECKS,
  type DeckId,
  type Decor,
  type EdgeId,
  FELTS,
  type FeltId,
  ambianceOf,
  edgeOf,
  resolveDecor,
} from './catalog'

/** The pattern of every id written, the same as the rules'. */
export const DECOR_ID = /^[a-z0-9-]{1,24}$/

/** The ambiances offered to a table: the drawn ones. */
export const CHOOSABLE_AMBIANCES = AMBIANCES.filter((a) => a.drawn)

/** A decor as written in its document, apart from the server's time. */
export interface DecorRecord extends Omit<Decor, 'edge'> {
  edge?: EdgeId
  by: PlayerId
}

/**
 * The decor once a choice is applied to the one in place (possibly absent or malformed):
 * what is not shown is cleaned. Another ambiance brings back its own deck, unless the
 * change names one.
 */
export function nextChoice(raw: unknown, change: Partial<Decor>): Decor {
  const now = resolveDecor(raw).choice
  const other = change.ambiance !== undefined && change.ambiance !== now.ambiance
  const deck = other && change.deck === undefined ? { deck: ambianceOf(change.ambiance!).ownDeck } : {}
  return { ...now, ...deck, ...change }
}

export function decorRecord(choice: Decor, by: PlayerId): DecorRecord {
  return {
    ambiance: choice.ambiance,
    felt: choice.felt,
    ...(choice.edge === null ? {} : { edge: choice.edge }),
    deck: choice.deck,
    back: choice.back,
    by,
  }
}

const AMBIANCE_PHRASES: Record<AmbianceId, string> = {
  classic: 'le Classique',
  poker: 'le Poker',
  foyer: 'le Foyer',
  grandma: 'Chez mamie',
  neon: "l'Arcade",
  guinguette: 'la Guinguette',
  chalet: 'le Chalet',
  jungle: 'la Jungle',
}

/** An ambiance's own rail, as the panel names it. */
const OWN_EDGE_PHRASES: Record<AmbianceEdgeId, string> = {
  bamboo: 'bambou',
}

/** "le Foyer" → "au Foyer", "l'Arcade" → "à l'Arcade", "la Jungle" → "à la Jungle". */
function at(named: string): string {
  if (named.startsWith('le ')) return `au ${named.slice(3)}`
  if (named.startsWith("l'") || named.startsWith('la ')) return `à ${named}`
  return named.charAt(0).toLowerCase() + named.slice(1)
}

/** How a choice reads in a sentence ("Roux a choisi le Foyer", "sans tapis au Foyer"). */
export const phrase = {
  ambiance: (id: AmbianceId): string => AMBIANCE_PHRASES[id],
  at: (id: AmbianceId): string => at(AMBIANCE_PHRASES[id]),
  ownEdge: (id: AmbianceEdgeId): string => OWN_EDGE_PHRASES[id],
  felt: (id: FeltId): string => `le tapis ${FELTS.find((f) => f.id === id)!.label}`,
  edge: (id: EdgeId): string => (id === 'none' ? 'la table sans bord' : `le bord ${edgeOf(id).label}`),
  deck: (id: DeckId): string => `les cartes ${DECKS.find((d) => d.id === id)!.label}`,
  back: (id: BackId): string => `le dos ${BACKS.find((b) => b.id === id)!.label}`,
}

/** The edge a choice lays in its ambiance, chosen or its own (none in the Foyer). */
const edgeShown = (choice: Decor): EdgeId | null => choice.edge ?? ambianceOf(choice.ambiance).ownEdge

/** Who chose, and what, to be told for a few seconds to the others. */
export interface Mention {
  by: PlayerId
  what: string
}

/**
 * What the others are told when a decor arrives: who chose, and what changed on the table
 * (the ambiance first, then the felt, the edge, the deck, the back). Nothing to the one who
 * chose, nor for a change that shows nothing new (the edge the ambiance already showed,
 * chosen). A decor not written yet is Classic.
 */
export function mentionOf(before: unknown, after: unknown, me: PlayerId | null): Mention | null {
  const by = (after as { by?: unknown } | null)?.by
  if (typeof by !== 'string' || by === me) return null
  const was = resolveDecor(before).choice
  const now = resolveDecor(after).choice
  if (now.ambiance !== was.ambiance) return { by, what: phrase.ambiance(now.ambiance) }
  if (now.felt !== was.felt) return { by, what: phrase.felt(now.felt) }
  const edge = edgeShown(now)
  if (edge !== null && edge !== edgeShown(was)) return { by, what: phrase.edge(edge) }
  if (now.deck !== was.deck) return { by, what: phrase.deck(now.deck) }
  if (now.back !== was.back) return { by, what: phrase.back(now.back) }
  return null
}
