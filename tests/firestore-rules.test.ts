/**
 * Tests des règles Firestore sur l'émulateur.
 *
 * Deux objectifs : qu'un joueur ne puisse pas lire la main d'un autre, et qu'un inconnu ou
 * un joueur qui bricole depuis la console ne puisse ni usurper un siège, ni réécrire la
 * partie, ni détruire des données. Chaque « attaque » de l'audit du 25/09 a son test.
 *
 * Lancement : npm run test:rules
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  type Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { DECK, shuffle } from '../src/game/cards'
import { dealHands } from '../src/game/deal'
import { DEFAULT_SEATING } from '../src/game/players'

let env: RulesTestEnvironment
const CODE = 'ABCD'

/** Chaque joueur occupe un siège via un compte anonyme (uid). */
const ROSTER = ['benel', 'roux', 'viv', 'romain'] as const
const UID: Record<string, string> = {
  benel: 'uid-b',
  roux: 'uid-r',
  viv: 'uid-v',
  romain: 'uid-ro',
}
/** Une partie en cours d'enchères, donne 1 : Benel a distribué. */
const GAME = {
  seats: Object.fromEntries(ROSTER.map((p) => [p, { uid: UID[p] }])),
  seatedUids: ROSTER.map((p) => UID[p]),
  seating: DEFAULT_SEATING,
  dealer: 'benel',
  phase: 'bidding',
  dealNumber: 1,
  scores: [0, 0],
  eventSeq: 5,
  moveSeq: 0,
  creatorId: 'romain',
}

const game = (db: Firestore) => doc(db, 'games', CODE)
const hand = (db: Firestore, p: string) => doc(db, 'games', CODE, 'hands', p)
const eventDoc = (db: Firestore, id: string) => doc(db, 'games', CODE, 'events', id)

/** Réécrit la partie sans passer par les règles : l'état de départ d'un test. */
const placeCard = (data: Record<string, unknown>) =>
  env.withSecurityRulesDisabled((ctx) => setDoc(game(ctx.firestore()), data))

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
    await setDoc(game(db), GAME)
    for (const pid of ROSTER) await setDoc(hand(db, pid), { cards: ['As', 'Ks', 'Qs'] })
    await setDoc(doc(db, 'games', CODE, 'deals', '1'), { hands: {} })
  })
})

const as = (uid: string) => env.authenticatedContext(uid).firestore()

describe('mains — étanchéité', () => {
  it('Roux lit sa propre main', async () => {
    await assertSucceeds(getDoc(hand(as(UID.roux), 'roux')))
  })

  it('Roux NE PEUT PAS lire la main de Viv', async () => {
    await assertFails(getDoc(hand(as(UID.roux), 'viv')))
  })

  it('un visiteur non authentifié ne lit aucune main', async () => {
    await assertFails(getDoc(hand(env.unauthenticatedContext().firestore(), 'roux')))
  })

  it("un compte qui n'occupe aucun siège ne lit rien", async () => {
    await assertFails(getDoc(hand(as('uid-inconnu'), 'romain')))
  })

  it("en posant une carte, on la retire de sa main — et c'est tout", async () => {
    await assertSucceeds(updateDoc(hand(as(UID.roux), 'roux'), { cards: ['As', 'Ks'] }))
  })

  it('on ne se donne pas de cartes', async () => {
    await assertFails(updateDoc(hand(as(UID.roux), 'roux'), { cards: ['As', 'Ks', 'Qs', 'Js'] }))
    await assertFails(updateDoc(hand(as(UID.roux), 'roux'), { cards: ['Js', 'Ks'] }))
  })

  it("personne n'écrit la main d'un autre hors distribution, pas même le donneur", async () => {
    await assertFails(updateDoc(hand(as(UID.roux), 'viv'), { cards: ['As'] }))
    await assertFails(setDoc(hand(as(UID.benel), 'roux'), { cards: ['7h'] }))
  })
})

describe('distribution', () => {
  /** La distribution telle que l'écrit l'app : les mains et la partie, dans la même écriture. */
  async function dealIt(uid: string, dealNumber: number) {
    const db = as(uid)
    const hands = dealHands(shuffle([...DECK]), 'benel', DEFAULT_SEATING)
    const batch = writeBatch(db)
    batch.update(game(db), { dealNumber, phase: 'bidding', eventSeq: 6 })
    batch.set(eventDoc(db, 'd'), { type: 'deal_started', dealNumber, dealer: 'benel', seq: 6 })
    batch.set(doc(db, 'games', CODE, 'deals', String(dealNumber)), { hands, cut: 3 })
    for (const p of ROSTER) batch.set(hand(db, p), { cards: hands[p] })
    await batch.commit()
    return hands
  }

  beforeEach(() => placeCard({ ...GAME, phase: 'scoring' }))

  it('le donneur écrit les quatre mains en ouvrant la donne ; chacun ne lit que la sienne', async () => {
    const hands = await assertSucceeds(dealIt(UID.benel, 2))
    const seen: string[] = []
    for (const pid of ROSTER) {
      const cards = (await getDoc(hand(as(UID[pid]), pid))).data()!.cards as string[]
      expect(cards).toEqual(hands[pid])
      seen.push(...cards)
      for (const other of ROSTER.filter((p) => p !== pid)) {
        await assertFails(getDoc(hand(as(UID[pid]), other)))
      }
    }
    expect([...seen].sort()).toEqual([...DECK].sort())
  })

  it('un autre que le donneur ne distribue pas', async () => {
    await assertFails(dealIt(UID.roux, 2))
  })

  it('le donneur ne réécrit pas les mains sans ouvrir de donne', async () => {
    await assertFails(setDoc(hand(as(UID.benel), 'roux'), { cards: ['7h'] }))
  })
})

describe("donne distribuée — scellée jusqu'à la fin", () => {
  it('illisible pendant la partie, même par un joueur', async () => {
    await assertFails(getDoc(doc(as(UID.benel), 'games', CODE, 'deals', '1')))
  })

  it('lisible une fois la partie terminée', async () => {
    await placeCard({ ...GAME, phase: 'finished' })
    await assertSucceeds(getDoc(doc(as(UID.benel), 'games', CODE, 'deals', '1')))
  })
})

describe('journal — append-only', () => {
  /** Un événement tel que l'écrit l'app : le numéro alloué par la partie, dans la même écriture. */
  function write(uid: string, event: Record<string, unknown>, seq = GAME.eventSeq + 1) {
    const db = as(uid)
    const batch = writeBatch(db)
    batch.update(game(db), { eventSeq: seq })
    batch.set(eventDoc(db, `e${seq}`), { ...event, seq })
    return batch.commit()
  }

  it('un joueur ajoute un événement en son nom', async () => {
    await assertSucceeds(
      write(UID.benel, { type: 'bid', player: 'benel', entry: { kind: 'pass', player: 'benel' } }),
    )
  })

  it("mais pas au nom d'un autre", async () => {
    await assertFails(
      write(UID.benel, { type: 'bid', player: 'roux', entry: { kind: 'pass', player: 'roux' } }),
    )
  })

  it('ni sous un numéro que la partie ne lui a pas alloué', async () => {
    await assertFails(setDoc(eventDoc(as(UID.benel), 'x'), { type: 'trick_done', seq: 99 }))
  })

  it('personne ne peut modifier ni effacer un événement écrit', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(eventDoc(ctx.firestore(), '1'), { type: 'bid', seq: 1 }),
    )
    await assertFails(setDoc(eventDoc(as(UID.benel), '1'), { type: 'triche', seq: 1 }))
    await assertFails(deleteDoc(eventDoc(as(UID.benel), '1')))
  })

  it('un étranger à la partie ne peut rien écrire', async () => {
    await assertFails(write('uid-intrus', { type: 'trick_done' }))
  })
})

describe('journal and analyses: read back once the game is over', () => {
  const analysis = (db: Firestore, n = '1') => doc(db, 'games', CODE, 'analyses', n)
  const journal = (db: Firestore) => query(collection(db, 'games', CODE, 'events'), orderBy('seq'))
  const judged = (by: string) => ({ judged: [], version: 1, by, at: serverTimestamp() })

  beforeEach(() =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(eventDoc(db, 'e1'), { type: 'deal_started', seq: 1 })
      await setDoc(analysis(db), { judged: [], version: 1, by: 'roux' })
    }),
  )

  it('a game in progress stays closed to a device that is not seated', async () => {
    await assertFails(getDoc(eventDoc(as('uid-curious'), 'e1')))
    await assertFails(getDocs(journal(as('uid-curious'))))
    await assertFails(getDoc(analysis(as('uid-curious'))))
    await assertSucceeds(getDocs(journal(as(UID.viv))))
    await assertSucceeds(getDoc(analysis(as(UID.viv))))
  })

  it('a finished game opens its journal and its analyses to any signed-in device', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertSucceeds(getDoc(eventDoc(as('uid-curious'), 'e1')))
    await assertSucceeds(getDocs(journal(as('uid-curious'))))
    await assertSucceeds(getDoc(analysis(as('uid-curious'))))
    await assertSucceeds(getDocs(collection(as('uid-curious'), 'games', CODE, 'analyses')))
  })

  it('but never to a visitor who is not signed in', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    const visitor = env.unauthenticatedContext().firestore()
    await assertFails(getDocs(journal(visitor)))
    await assertFails(getDoc(analysis(visitor)))
  })

  it('a cancelled game stays closed', async () => {
    await placeCard({ ...GAME, phase: 'cancelled' })
    await assertFails(getDocs(journal(as('uid-curious'))))
    await assertFails(getDoc(analysis(as('uid-curious'))))
  })

  it('a reader of a finished game writes no event, but may keep a missing analysis', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertFails(setDoc(eventDoc(as('uid-curious'), 'e9'), { type: 'trick_done', seq: GAME.eventSeq }))
    // The analysis of all the games runs from one device, seated or not.
    await assertSucceeds(setDoc(analysis(as('uid-curious'), '2'), judged('romain')))
    // The first one stands, and nobody rewrites it.
    await assertFails(setDoc(analysis(as(UID.roux), '2'), judged('roux')))
    await assertFails(setDoc(analysis(as('uid-curious'), '1'), judged('romain')))
    await assertFails(setDoc(analysis(as('uid-curious'), '3'), { ...judged('romain'), extra: 1 }))
  })

  it('in a game in progress, only a seated device keeps an analysis, in the name of its seat', async () => {
    await assertFails(setDoc(analysis(as('uid-curious'), '2'), judged('romain')))
    await assertFails(setDoc(analysis(as(UID.viv), '2'), judged('roux')))
    await assertSucceeds(setDoc(analysis(as(UID.roux), '2'), judged('roux')))
  })
})

describe('analyses: one per deal and per version of the method', () => {
  const analysis = (db: Firestore, id: string) => doc(db, 'games', CODE, 'analyses', id)
  const judged = (version: unknown, extra: Record<string, unknown> = {}) => ({
    judged: [],
    version,
    by: 'romain',
    at: serverTimestamp(),
    ...extra,
  })
  const curious = () => as('uid-curious')
  const kept = (id: string, version: number) =>
    env.withSecurityRulesDisabled((ctx) =>
      setDoc(analysis(ctx.firestore(), id), { judged: [], version, by: 'roux' }),
    )

  beforeEach(() => placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] }))

  it('a higher version is written next to the older one, whichever id that one has', async () => {
    await kept('1', 1)
    await kept('2-v1', 1)
    await assertSucceeds(setDoc(analysis(curious(), '1-v2'), judged(2)))
    await assertSucceeds(setDoc(analysis(curious(), '2-v2'), judged(2)))
    await assertSucceeds(setDoc(analysis(curious(), '2-v13'), judged(13)))
    for (const id of ['1', '2-v1']) {
      const older = await getDoc(analysis(curious(), id))
      expect(older.data(), id).toMatchObject({ version: 1, by: 'roux' })
    }
  })

  it('the same version is written once: under its own id, or under the bare number of the deal', async () => {
    await assertSucceeds(setDoc(analysis(curious(), '3-v2'), judged(2)))
    await assertFails(setDoc(analysis(curious(), '3-v2'), judged(2)))
    await assertFails(setDoc(analysis(as(UID.roux), '3-v2'), judged(2, { by: 'roux' })))

    await kept('4', 1)
    await assertFails(setDoc(analysis(curious(), '4-v1'), judged(1)))
    await kept('5-v1', 1)
    await assertFails(setDoc(analysis(curious(), '5'), judged(1)))
  })

  it('the version of the document is the one of its id', async () => {
    await assertFails(setDoc(analysis(curious(), '6-v2'), judged(1)))
    await assertFails(setDoc(analysis(curious(), '6-v1'), judged(2)))
    await assertFails(setDoc(analysis(curious(), '6-v1'), judged('1')))
    await assertSucceeds(setDoc(analysis(curious(), '6-v1'), judged(1)))
  })

  it('the bare number of the deal is version 1, and no other', async () => {
    await assertSucceeds(setDoc(analysis(curious(), '7'), judged(1)))
    await assertFails(setDoc(analysis(curious(), '8'), judged(2)))
  })

  it('refuses any other id', async () => {
    for (const id of ['1-v', '1-v0', 'x-v1', '1234-v1', '1-v1-v1', 'v1'])
      await assertFails(setDoc(analysis(curious(), id), judged(1)))
    await assertFails(setDoc(analysis(curious(), '1-v0'), judged(0)))
    await assertFails(setDoc(analysis(curious(), '1-v-1'), judged(-1)))
    await assertFails(setDoc(analysis(curious(), '1-v01'), judged(1)))
  })

  it('in a game in progress, only a seated device keeps one, in the name of its seat', async () => {
    await placeCard(GAME)
    await assertFails(setDoc(analysis(curious(), '1-v2'), judged(2)))
    await assertFails(setDoc(analysis(as(UID.viv), '1-v2'), judged(2, { by: 'roux' })))
    await assertSucceeds(setDoc(analysis(as(UID.roux), '1-v2'), judged(2, { by: 'roux' })))
  })
})

describe('analysis summaries: one per finished game, written once', () => {
  const summary = (db: Firestore, id = `${CODE}-v1`) => doc(db, 'analysisSummaries', id)
  const body = (extra: Record<string, unknown> = {}) => ({
    code: CODE,
    version: 1,
    players: { viv: { best: 1, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, oddsLost: 0 } },
    deals: 1,
    at: serverTimestamp(),
    ...extra,
  })

  it('any signed-in device keeps the summary of a finished game, and nobody rewrites it', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertSucceeds(setDoc(summary(as('uid-curious')), body()))
    await assertFails(setDoc(summary(as(UID.viv)), body({ deals: 2 })))
    await assertSucceeds(getDoc(summary(as(UID.viv))))
    await assertFails(getDoc(summary(env.unauthenticatedContext().firestore())))
  })

  it('refuses a game in progress, a mismatched id and unknown fields', async () => {
    await assertFails(setDoc(summary(as(UID.viv)), body()))
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertFails(setDoc(summary(as(UID.viv), `${CODE}-v2`), body()))
    await assertFails(setDoc(summary(as(UID.viv)), body({ extra: true })))
  })

  it('may keep the figures of each deal, one entry per deal it adds up', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    const byDeal = [{ deal: 1, players: { viv: { judged: 1 } } }]
    await assertFails(setDoc(summary(as(UID.viv)), body({ byDeal: { 1: {} } })))
    await assertFails(setDoc(summary(as(UID.viv)), body({ byDeal: [] })))
    await assertSucceeds(setDoc(summary(as(UID.viv)), body({ byDeal })))
  })

  it('a higher version is written next to the older one', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertSucceeds(setDoc(summary(as(UID.viv)), body()))
    await assertSucceeds(setDoc(summary(as(UID.viv), `${CODE}-v2`), body({ version: 2 })))
  })
})

describe('la partie — ce qu’un joueur peut changer', () => {
  it('suivre le jeu : numéro du journal, phase, scores qui montent', async () => {
    await assertSucceeds(
      updateDoc(game(as(UID.viv)), { eventSeq: 6, moveSeq: 1, phase: 'playing', scores: [0, 90] }),
    )
  })

  it('pas finir la partie sans objectif dépassé (pour desceller la donne en cours)', async () => {
    await assertFails(updateDoc(game(as(UID.viv)), { eventSeq: 6, phase: 'finished' }))
  })

  it('pas baisser un score, ni en ajouter plus que ne vaut une donne', async () => {
    await placeCard({ ...GAME, scores: [500, 300] })
    await assertFails(updateDoc(game(as(UID.viv)), { eventSeq: 6, scores: [400, 300] }))
    await assertFails(updateDoc(game(as(UID.viv)), { eventSeq: 6, scores: [1600, 300] }))
  })

  it('pas vider le document, ni toucher aux sièges ou au placement en cours de partie', async () => {
    await assertFails(setDoc(game(as(UID.viv)), {}))
    await assertFails(
      updateDoc(game(as(UID.viv)), { eventSeq: 6, seating: ['viv', 'roux', 'benel', 'romain'] }),
    )
  })

  it('un étranger ne change rien', async () => {
    await assertFails(updateDoc(game(as('uid-intrus')), { eventSeq: 6, phase: 'playing' }))
  })

  it('personne ne supprime une partie', async () => {
    await assertFails(deleteDoc(game(as(UID.viv))))
  })

  it('« Rejouer » note la partie suivante une fois, sur une partie finie', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertSucceeds(updateDoc(game(as(UID.viv)), { nextGame: 'WXYZ' }))
    await assertFails(updateDoc(game(as(UID.roux)), { nextGame: 'QRST' }))
  })

  it('après « Rejouer », les équipes changent avant que tout le monde soit revenu', async () => {
    // Le placement est connu dès la création ; seul Romain est déjà assis.
    await placeCard({
      ...GAME,
      seats: { romain: { uid: UID.romain } },
      seatedUids: [UID.romain],
      phase: 'lobby',
      dealNumber: 0,
    })
    const autre = ['romain', 'viv', 'benel', 'roux']
    await assertSucceeds(updateDoc(game(as(UID.romain)), { eventSeq: 6, seating: autre, dealer: autre[1] }))
    // Mais pas avec un joueur qui n'était pas de la partie.
    await placeCard({
      ...GAME,
      seats: { romain: { uid: UID.romain } },
      seatedUids: [UID.romain],
      phase: 'lobby',
      dealNumber: 0,
    })
    const intrus = ['romain', 'viv', 'jean', 'roux']
    await assertFails(updateDoc(game(as(UID.romain)), { eventSeq: 6, seating: intrus, dealer: intrus[1] }))
  })
})

describe('création de partie', () => {
  const fresh = (uid: string) => ({
    seats: { romain: { uid } },
    seatedUids: [uid],
    seating: null,
    dealer: 'romain',
    phase: 'lobby',
    dealNumber: 0,
    scores: [0, 0],
    eventSeq: 0,
    moveSeq: 0,
    creatorId: 'romain',
  })

  it('son créateur seul assis, rien de joué', async () => {
    await assertSucceeds(setDoc(doc(as(UID.romain), 'games', 'NEUF'), fresh(UID.romain)))
  })

  it("pas au nom d'un autre, ni déjà commencée", async () => {
    await assertFails(setDoc(doc(as(UID.viv), 'games', 'NEUF'), fresh(UID.romain)))
    await assertFails(
      setDoc(doc(as(UID.romain), 'games', 'NEUF'), { ...fresh(UID.romain), scores: [900, 0] }),
    )
  })

  it('jamais par-dessus une partie existante', async () => {
    await assertFails(setDoc(game(as(UID.romain)), fresh(UID.romain)))
  })
})

describe('prise de siège', () => {
  const lobby = {
    ...GAME,
    seats: { benel: { uid: UID.benel } },
    seatedUids: [UID.benel],
    seating: null,
    phase: 'lobby',
    dealNumber: 0,
  }
  beforeEach(() => placeCard(lobby))

  it('un joueur pas encore assis prend un siège libre', async () => {
    await assertSucceeds(
      updateDoc(game(as(UID.roux)), {
        'seats.roux': { uid: UID.roux },
        seatedUids: [UID.benel, UID.roux],
        lastSeat: 'roux',
      }),
    )
  })

  it("mais ne déloge personne en s'asseyant", async () => {
    await assertFails(
      updateDoc(game(as(UID.roux)), {
        'seats.benel': { uid: UID.roux },
        seatedUids: [UID.benel, UID.roux],
        lastSeat: 'benel',
      }),
    )
    await assertFails(
      updateDoc(game(as(UID.roux)), {
        'seats.roux': { uid: UID.roux },
        seatedUids: [UID.roux], // Benel a disparu
        lastSeat: 'roux',
      }),
    )
  })

  it("ni pour quelqu'un d'autre", async () => {
    await assertFails(
      updateDoc(game(as(UID.roux)), {
        'seats.viv': { uid: UID.viv },
        seatedUids: [UID.benel, UID.viv],
        lastSeat: 'viv',
      }),
    )
  })
})

describe('sièges en cours de partie : l’audit du 25/09', () => {
  it("un inconnu ne prend pas le siège d'un joueur (pour lire sa main)", async () => {
    await assertFails(
      updateDoc(game(as('uid-intrus')), {
        'seats.viv': { uid: 'uid-intrus' },
        seatedUids: [...GAME.seatedUids, 'uid-intrus'],
        lastSeat: 'viv',
      }),
    )
  })

  it('un joueur assis ne prend pas non plus celui de son voisin', async () => {
    await assertFails(
      updateDoc(game(as(UID.roux)), {
        'seats.viv': { uid: UID.roux },
        lastSeat: 'viv',
      }),
    )
  })

  it("un joueur assis remplace un absent par un bot, qui garde le compte de l'absent", async () => {
    await assertSucceeds(
      updateDoc(game(as(UID.roux)), {
        'seats.viv': { uid: UID.roux, bot: true, level: 'basic', replaced: true, formerUid: UID.viv },
        lastSeat: 'viv',
      }),
    )
    // Seul le compte de Viv reprend sa place.
    await assertFails(
      updateDoc(game(as('uid-intrus')), {
        'seats.viv': { uid: 'uid-intrus', botAssisted: true },
        seatedUids: [...GAME.seatedUids, 'uid-intrus'],
        lastSeat: 'viv',
      }),
    )
    await assertSucceeds(
      updateDoc(game(as(UID.viv)), { 'seats.viv': { uid: UID.viv, botAssisted: true }, lastSeat: 'viv' }),
    )
  })

  it("un inconnu ne s'empare pas d'un bot ; un joueur assis reprend un bot muet", async () => {
    await placeCard({
      ...GAME,
      seats: { ...GAME.seats, viv: { uid: 'uid-hote-disparu', bot: true, level: 'expert' } },
    })
    await assertFails(
      updateDoc(game(as('uid-intrus')), {
        'seats.viv': { uid: 'uid-intrus', bot: true, level: 'expert' },
        seatedUids: [...GAME.seatedUids, 'uid-intrus'],
        lastSeat: 'viv',
      }),
    )
    await assertSucceeds(
      updateDoc(game(as(UID.roux)), {
        'seats.viv': { uid: UID.roux, bot: true, level: 'expert' },
        lastSeat: 'viv',
      }),
    )
  })
})

describe('table complétée par le quatrième arrivé', () => {
  const threeSeated = {
    ...GAME,
    seats: { benel: { uid: UID.benel }, roux: { uid: UID.roux }, viv: { uid: UID.viv } },
    seatedUids: [UID.benel, UID.roux, UID.viv],
    seating: null,
    phase: 'lobby',
    dealNumber: 0,
  }
  const arrival = {
    'seats.romain': { uid: UID.romain },
    seatedUids: [...threeSeated.seatedUids, UID.romain],
    lastSeat: 'romain',
    seating: DEFAULT_SEATING,
    dealer: DEFAULT_SEATING[1],
  }

  it("fixe le placement et le donneur en s'asseyant", async () => {
    await placeCard(threeSeated)
    await assertSucceeds(updateDoc(game(as(UID.romain)), arrival))
  })

  it('mais ne peut plus changer un placement déjà fixé', async () => {
    await placeCard({ ...threeSeated, seating: ['viv', 'roux', 'benel', 'romain'] })
    await assertFails(updateDoc(game(as(UID.romain)), arrival))
  })

  it("et un cinquième ne s'assied pas", async () => {
    await placeCard(GAME)
    await assertFails(
      updateDoc(game(as('uid-cinq')), {
        'seats.jean': { uid: 'uid-cinq' },
        seatedUids: [...GAME.seatedUids, 'uid-cinq'],
        lastSeat: 'jean',
      }),
    )
  })
})

describe('archives', () => {
  const archive = { code: CODE, scores: [1010, 300] }

  it('pas avant la fin de la partie (une fausse archive bloquerait la vraie)', async () => {
    await assertFails(setDoc(doc(as(UID.viv), 'archives', CODE), archive))
  })

  it('une fois la partie finie, par un joueur, une seule fois', async () => {
    await placeCard({ ...GAME, phase: 'finished', scores: [1010, 300] })
    await assertFails(setDoc(doc(as('uid-intrus'), 'archives', CODE), archive))
    await assertSucceeds(setDoc(doc(as(UID.viv), 'archives', CODE), archive))
    await assertFails(setDoc(doc(as(UID.roux), 'archives', CODE), { ...archive, scores: [0, 2000] }))
  })
})

describe('joueurs ajoutés', () => {
  const newPlayer = (name: string) => ({ name, createdAt: serverTimestamp() })

  it('tout joueur connecté peut en ajouter un', async () => {
    await assertSucceeds(setDoc(doc(as(UID.viv), 'players', 'jean-eric'), newPlayer('Jean-Éric')))
  })

  it('refuse un identifiant mal formé ou un nom trop long', async () => {
    await assertFails(setDoc(doc(as(UID.viv), 'players', 'Jean Éric'), newPlayer('Jean Éric')))
    await assertFails(setDoc(doc(as(UID.viv), 'players', 'long'), newPlayer('x'.repeat(21))))
  })

  it('refuse un identifiant de bot', async () => {
    await assertFails(setDoc(doc(as(UID.viv), 'players', 'bot-basic-1'), newPlayer('Bot')))
  })

  it('refuse un champ en trop', async () => {
    await assertFails(setDoc(doc(as(UID.viv), 'players', 'jean'), { ...newPlayer('Jean'), admin: true }))
  })

  it('ne se modifie ni ne se supprime', async () => {
    await assertSucceeds(setDoc(doc(as(UID.viv), 'players', 'jean'), newPlayer('Jean')))
    await assertFails(setDoc(doc(as(UID.roux), 'players', 'jean'), newPlayer('Jeannot')))
    await assertFails(deleteDoc(doc(as(UID.roux), 'players', 'jean')))
  })

  it('refuse un anonyme non connecté', async () => {
    await assertFails(
      setDoc(doc(env.unauthenticatedContext().firestore(), 'players', 'jean'), newPlayer('Jean')),
    )
  })
})
