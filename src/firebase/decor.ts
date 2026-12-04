/**
 * The table's shared decor in Firestore (docs/DECOR.md): one document apart from the game,
 * `decor/current`, under the coinche's game, the enculette's, or the named table. Any
 * seated player writes it, in their own name; the four screens listen to it. Nothing here
 * touches the game's document, its journal or its transactions.
 */
import { type DocumentData, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import type { Decor } from '../decor/catalog'
import { decorRecord } from '../decor/shared'
import type { PlayerId } from '../game/players'
import { type Client, mainClient } from './app'
import { getDoc, onSnapshot } from './meter'

/** Where a decor lives: a coinche game, an enculette, or a named table. */
export type DecorHome = { kind: 'games' | 'enculettes' | 'tables'; id: string }

export const decorRef = (home: DecorHome, c: Client = mainClient) =>
  doc(c.db, home.kind, home.id, 'decor', 'current')

/** The decor as written, or null when nobody has chosen one yet. */
export async function readDecor(home: DecorHome, c: Client = mainClient): Promise<DocumentData | null> {
  const snap = await getDoc(decorRef(home, c))
  return snap.exists() ? snap.data() : null
}

/** A seated player's choice, in their own name. */
export async function writeDecor(
  home: DecorHome,
  choice: Decor,
  by: PlayerId,
  c: Client = mainClient,
): Promise<void> {
  await setDoc(decorRef(home, c), { ...decorRecord(choice, by), at: serverTimestamp() })
}

/**
 * The decor of one place taken up by another, in the name of the one who copies: the
 * next game after "Rejouer", a game created at a named table, the lobby switched between
 * the coinche and the enculette. Nothing chosen, nothing copied: the new game is Classic.
 * Returns whether a decor was copied.
 */
export async function copyDecor(
  from: DecorHome,
  to: DecorHome,
  by: PlayerId,
  c: Client = mainClient,
): Promise<boolean> {
  const raw = await readDecor(from, c)
  if (!raw) return false
  await setDoc(decorRef(to, c), {
    ambiance: raw.ambiance,
    felt: raw.felt,
    back: raw.back,
    // A decor written before the decks existed has none: the Classic deck, by resolution;
    // one without an edge leaves each ambiance its own.
    ...(raw.deck === undefined ? {} : { deck: raw.deck }),
    ...(raw.edge === undefined ? {} : { edge: raw.edge }),
    by,
    at: serverTimestamp(),
  })
  return true
}

/** Where a state of the decor comes from. */
export interface DecorSource {
  /** This device's own write, not yet confirmed by the server. */
  pending: boolean
  /** The device's cache, before the server has answered. */
  fromCache: boolean
}

/**
 * Listens to a decor: the raw document (null when none is written yet), and where it comes
 * from. One read when it opens, one per change.
 */
export function watchDecor(
  home: DecorHome,
  next: (raw: DocumentData | null, source: DecorSource) => void,
  error: (e: Error) => void,
  c: Client = mainClient,
): () => void {
  return onSnapshot(
    decorRef(home, c),
    (snap) =>
      next(snap.exists() ? snap.data() : null, {
        pending: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      }),
    error,
  )
}
