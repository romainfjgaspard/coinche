/**
 * The Firestore rules of the table's shared decor (docs/DECOR.md), on the emulator: a
 * document apart from the game (`games/{code}/decor/current`, the enculette's, the named
 * table's), read and written by a seated player only, with five fields (and a deck and an
 * edge) only.
 *
 * Run: npm run test:rules
 */
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { type Firestore, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { DEFAULT_SEATING } from '../src/game/players'

let env: RulesTestEnvironment
const CODE = 'DKRT'
const ENC = 'NKLT'
const TABLE = 'potes'

const ROSTER = ['benel', 'roux', 'viv', 'romain'] as const
const UID: Record<string, string> = { benel: 'uid-b', roux: 'uid-r', viv: 'uid-v', romain: 'uid-ro' }
const STRANGER = 'uid-stranger'

const GAME = {
  seats: Object.fromEntries(ROSTER.map((p) => [p, { uid: UID[p] }])),
  seatedUids: ROSTER.map((p) => UID[p]),
  seating: DEFAULT_SEATING,
  dealer: 'benel',
  phase: 'playing',
  dealNumber: 3,
  scores: [120, 80],
  eventSeq: 40,
  moveSeq: 30,
  creatorId: 'romain',
}
/** An enculette at three, Roux not among them. */
const ENCULETTE = {
  seats: { romain: { uid: UID.romain }, benel: { uid: UID.benel }, viv: { uid: UID.viv } },
  seatedUids: [UID.romain, UID.benel, UID.viv],
  seating: ['romain', 'benel', 'viv'],
  dealer: 'romain',
  phase: 'playing',
  dealNumber: 1,
  plays: [],
  totals: {},
  history: [],
  target: 500,
  eventSeq: 4,
  creatorId: 'romain',
}

const gameDecor = (db: Firestore, code = CODE) => doc(db, 'games', code, 'decor', 'current')
const encDecor = (db: Firestore) => doc(db, 'enculettes', ENC, 'decor', 'current')
const tableDecor = (db: Firestore, name = TABLE) => doc(db, 'tables', name, 'decor', 'current')

const choice = (by: string, extra: Record<string, unknown> = {}) => ({
  ambiance: 'foyer',
  felt: 'burgundy',
  back: 'art-deco',
  by,
  at: serverTimestamp(),
  ...extra,
})

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-coinche',
    firestore: {
      rules: (await import('node:fs')).readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  })
})

afterAll(() => env.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'games', CODE), GAME)
    await setDoc(doc(db, 'enculettes', ENC), ENCULETTE)
    await setDoc(doc(db, 'tables', TABLE), { current: CODE, updatedAt: new Date() })
    await setDoc(gameDecor(db), {
      ambiance: 'poker',
      felt: 'green',
      back: 'matching',
      by: 'viv',
      at: new Date(),
    })
  })
})

const as = (uid: string) => env.authenticatedContext(uid).firestore()

describe("the game's decor", () => {
  it('a seated player reads it and chooses one, at any moment of the game', async () => {
    await assertSucceeds(getDoc(gameDecor(as(UID.roux))))
    await assertSucceeds(setDoc(gameDecor(as(UID.roux)), choice('roux')))
  })

  it('a stranger to the game neither reads nor writes it', async () => {
    await assertFails(getDoc(gameDecor(as(STRANGER))))
    await assertFails(setDoc(gameDecor(as(STRANGER)), choice('roux')))
    await assertFails(getDoc(gameDecor(env.unauthenticatedContext().firestore())))
  })

  it("a player chooses in their own name only, never in another's", async () => {
    await assertFails(setDoc(gameDecor(as(UID.roux)), choice('viv')))
    await assertFails(setDoc(gameDecor(as(UID.roux)), choice('nobody')))
  })

  it('refuses a field too many, a missing one, or a malformed one', async () => {
    const db = as(UID.roux)
    await assertFails(setDoc(gameDecor(db), choice('roux', { volume: 11 })))
    const { back: _back, ...withoutBack } = choice('roux')
    await assertFails(setDoc(gameDecor(db), withoutBack))
    await assertFails(setDoc(gameDecor(db), choice('roux', { ambiance: 'Foyer' })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { felt: 'x'.repeat(25) })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { back: '' })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { back: 7 })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { at: new Date(2020, 0, 1) })))
  })

  it('takes a deck, checked like the other ids, and still takes a decor without one', async () => {
    const db = as(UID.roux)
    await assertSucceeds(setDoc(gameDecor(db), choice('roux', { deck: 'presidentiel' })))
    await assertSucceeds(setDoc(gameDecor(db), choice('roux')))
    await assertFails(setDoc(gameDecor(db), choice('roux', { deck: 'Présidentiel' })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { deck: 3 })))
    await assertSucceeds(setDoc(encDecor(as(UID.viv)), choice('viv', { deck: 'presidentiel' })))
    await assertSucceeds(setDoc(tableDecor(as(UID.romain)), choice('romain', { deck: 'presidentiel' })))
  })

  it('takes a deck and a back added to the catalogue later, Canopée, without new rules', async () => {
    const db = as(UID.roux)
    await assertSucceeds(setDoc(gameDecor(db), choice('roux', { deck: 'canopee', back: 'canopee' })))
    await assertSucceeds(setDoc(encDecor(as(UID.viv)), choice('viv', { deck: 'canopee' })))
    await assertSucceeds(setDoc(tableDecor(as(UID.romain)), choice('romain', { back: 'canopee' })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { deck: 'Canopée' })))
  })

  it('takes the Arcade deck, drawn by the app, without new rules', async () => {
    await assertSucceeds(setDoc(gameDecor(as(UID.roux)), choice('roux', { deck: 'arcade' })))
    await assertSucceeds(setDoc(encDecor(as(UID.viv)), choice('viv', { deck: 'arcade' })))
    await assertFails(setDoc(gameDecor(as(UID.roux)), choice('roux', { deck: 'Arcade' })))
  })

  it('takes an edge, checked like the other ids, and still takes a decor without one', async () => {
    const db = as(UID.roux)
    await assertSucceeds(setDoc(gameDecor(db), choice('roux', { edge: 'black-leather' })))
    await assertSucceeds(setDoc(gameDecor(db), choice('roux', { edge: 'none', deck: 'presidentiel' })))
    await assertSucceeds(setDoc(gameDecor(db), choice('roux')))
    await assertFails(setDoc(gameDecor(db), choice('roux', { edge: 'Cuir noir' })))
    await assertFails(setDoc(gameDecor(db), choice('roux', { edge: null })))
    await assertSucceeds(setDoc(encDecor(as(UID.viv)), choice('viv', { edge: 'oak' })))
    await assertSucceeds(setDoc(tableDecor(as(UID.romain)), choice('romain', { edge: 'brass' })))
  })

  it('takes an id the catalogue does not know yet: the pattern decides, not a list', async () => {
    await assertSucceeds(setDoc(gameDecor(as(UID.roux)), choice('roux', { ambiance: 'disco-2030' })))
  })

  it('nobody deletes it, and it is no other document of the game', async () => {
    await assertFails(deleteDoc(gameDecor(as(UID.roux))))
    await assertFails(setDoc(doc(as(UID.roux), 'games', CODE, 'decor', 'other'), choice('roux')))
  })
})

describe("the enculette's decor", () => {
  it('a player seated at the enculette reads and writes it', async () => {
    await assertSucceeds(setDoc(encDecor(as(UID.viv)), choice('viv')))
    await assertSucceeds(getDoc(encDecor(as(UID.benel))))
  })

  it('anyone else, even seated at another game, does not', async () => {
    await assertFails(getDoc(encDecor(as(UID.roux))))
    await assertFails(setDoc(encDecor(as(UID.roux)), choice('roux')))
    await assertFails(setDoc(encDecor(as(UID.viv)), choice('benel')))
    await assertFails(setDoc(encDecor(as(UID.viv)), choice('viv', { extra: true })))
  })
})

describe("the named table's decor", () => {
  it("a player seated at the table's game in progress reads and writes it", async () => {
    await assertSucceeds(setDoc(tableDecor(as(UID.romain)), choice('romain')))
    await assertSucceeds(getDoc(tableDecor(as(UID.benel))))
  })

  it('a stranger to that game does not, nor anyone at a table that does not exist', async () => {
    await assertFails(getDoc(tableDecor(as(STRANGER))))
    await assertFails(setDoc(tableDecor(as(STRANGER)), choice('roux')))
    await assertFails(setDoc(tableDecor(as(UID.romain), 'nowhere'), choice('romain')))
  })

  it('in their own name, with the five fields only', async () => {
    await assertFails(setDoc(tableDecor(as(UID.romain)), choice('viv')))
    await assertFails(setDoc(tableDecor(as(UID.romain)), choice('romain', { current: 'ZZZZ' })))
  })

  it("leaves the table's own document to its rules: the decor does not widen them", async () => {
    // The table points at a game in progress: nobody, not even a seated player, moves it.
    await assertFails(
      setDoc(doc(as(UID.romain), 'tables', TABLE), { current: CODE, updatedAt: serverTimestamp() }),
    )
    await assertFails(
      setDoc(doc(as(UID.romain), 'tables', TABLE), {
        current: CODE,
        updatedAt: serverTimestamp(),
        decor: { ambiance: 'foyer' },
      }),
    )
  })
})
