/**
 * The database as the scripts read it: plain data, through firebase-admin, on the real
 * database (from Google Cloud Shell, signed in to the project's account, no key) or on the
 * emulator (`FIRESTORE_EMULATOR_HOST` and `PROJECT`).
 *
 * This module only reads. A script that also writes does it itself, through `patiently`.
 */
import { initializeApp } from 'firebase-admin/app'
import { type Firestore, type QuerySnapshot, getFirestore } from 'firebase-admin/firestore'
import type { Card } from '../src/game/cards'
import type { GameEvent } from '../src/game/events'

export const PROJECT = process.env.PROJECT ?? 'coinche-e708b'
export const EMULATOR = Boolean(process.env.FIRESTORE_EMULATOR_HOST)

const TIMEOUT_S = 30
const ATTEMPTS = 10
const PAGE = 300

let clients = 0
let current: Firestore | null = null

/** A new client, with connections of its own. */
function connect(): Firestore {
  clients += 1
  const db = getFirestore(initializeApp({ projectId: PROJECT }, `script-${clients}`))
  // REST rather than gRPC: in Cloud Shell, a gRPC request can hang for 300 s. The emulator
  // only speaks REST to Google credentials, so it keeps gRPC.
  db.settings({ ignoreUndefinedProperties: true, ...(EMULATOR ? {} : { preferRest: true }) })
  return db
}

/**
 * A request that does not answer within 30 s is dropped and sent again, up to 10 times. In
 * Cloud Shell a request can hang without ever failing, and sending it again on the same
 * client often fails too (a dead connection kept in reserve): each new attempt starts from a
 * new client.
 */
export async function patiently<T>(label: string, run: (db: Firestore) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label} : pas de réponse en ${TIMEOUT_S} s`)),
        TIMEOUT_S * 1000,
      )
    })
    try {
      return await Promise.race([run((current ??= connect())), timeout])
    } catch (e) {
      if (attempt === ATTEMPTS) throw e
      console.log(
        `   ${e instanceof Error ? e.message : String(e)}, nouvel essai (${attempt + 1}/${ATTEMPTS})…`,
      )
      current = connect()
    } finally {
      clearTimeout(timer)
    }
  }
}

/** Every document of a collection, with its id. */
export async function readAll<T>(path: string): Promise<{ id: string; data: T }[]> {
  const snap = await patiently(path, (db) => db.collection(path).get())
  return snap.docs.map((d) => ({ id: d.id, data: d.data() as T }))
}

/** The journal of a game, page by page: one large read can time out. */
export async function readEvents(code: string): Promise<GameEvent[]> {
  const events: GameEvent[] = []
  let last: number | null = null
  for (;;) {
    const after: number | null = last
    const snap = await patiently(`${code}, journal après ${events.length}`, (db): Promise<QuerySnapshot> => {
      const q = db.collection('games').doc(code).collection('events').orderBy('seq').limit(PAGE)
      return (after === null ? q : q.startAfter(after)).get()
    })
    const page = snap.docs.map((d) => d.data() as GameEvent)
    events.push(...page)
    if (page.length < PAGE) return events
    last = page[page.length - 1].seq
  }
}

/** The hands dealt in a game, by deal number. */
export async function readHands(code: string): Promise<Record<number, Record<string, Card[]>>> {
  const deals = await readAll<{ hands?: Record<string, Card[]> }>(`games/${code}/deals`)
  return Object.fromEntries(deals.map((d) => [Number(d.id), d.data.hands ?? {}]))
}
