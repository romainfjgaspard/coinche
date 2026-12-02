/**
 * L'enculette en ligne : Firestore, collection `enculettes/{code}`, à part de la coinche.
 *
 * Plus simple que la coinche, et voulu ainsi : les cartes de la donne en cours sont
 * gardées **dans le document de la partie** (`plays`). Poser une carte se fait alors en
 * une seule transaction, qui relit la partie et la main, vérifie le tour et le coup avec
 * le moteur, retire la carte, ferme le pli et, au huitième, la donne (décompte, totaux,
 * fin de partie), et écrit le journal. Deux joueurs qui jouent en même temps : la
 * transaction du second se rejoue sur l'état neuf, et son coup est refusé s'il n'est
 * plus à lui.
 *
 * Le journal (`events`) garde tout, comme pour la coinche : de quoi archiver et calculer
 * des statistiques plus tard. Les mains sont privées (`hands/{joueur}`), la donne
 * distribuée scellée jusqu'à la fin (`deals/{n}`).
 */
import {
  type Transaction,
  arrayUnion,
  collection,
  doc,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { getDoc, onSnapshot, runTransaction } from './meter'
import { type Client, mainClient } from './app'
import { type GameDoc, cancelGame, createGame, newCode, signIn } from './game'
import type { Card, Suit } from '../game/cards'
import type { PlayerId } from '../game/players'
import {
  type DealState,
  type Play,
  type Seating3,
  applyPlayed,
  dealHands,
  isDealOver,
  isGameOver,
  newDeal,
  nextDealer,
  play,
  scoreDeal,
  shuffled,
  winnersOf,
} from '../enculette/engine'

export type EncPhase = 'lobby' | 'playing' | 'scoring' | 'finished' | 'cancelled'

/** Une donne terminée, sur la feuille de scores. */
export interface EncDealLine {
  dealNumber: number
  dealer: PlayerId
  points: Record<PlayerId, number>
  tricks: Record<PlayerId, number>
  trump: Suit | null
  capot: PlayerId | null
}

export interface EncDoc {
  /** joueur → compte anonyme qui occupe le siège */
  seats: Record<PlayerId, { uid: string }>
  seatedUids: string[]
  creatorId: PlayerId
  /** Les trois places, tirées au sort à l'arrivée du troisième ; nul avant */
  seating: Seating3 | null
  /** Le donneur de la donne en cours (ou de la prochaine, au salon) */
  dealer: PlayerId | null
  phase: EncPhase
  dealNumber: number
  /** Les cartes posées dans la donne en cours, dans l'ordre */
  plays: Play[]
  totals: Record<PlayerId, number>
  history: EncDealLine[]
  /** La limite à dépasser pour finir la partie */
  target: number
  winners: PlayerId[]
  eventSeq: number
  createdAt: unknown
  /** Le siège touché par la dernière arrivée : les règles le contrôlent */
  lastSeat?: PlayerId
  /** Set when the lobby switched to a coinche: the code of the game that replaces it */
  switchedTo?: string
}

/** Le journal de l'enculette. */
export type EncEvent = { seq: number; at: number } & (
  | { type: 'created'; player: PlayerId; target: number }
  | { type: 'joined'; player: PlayerId }
  | { type: 'seating_set'; seating: Seating3; dealer: PlayerId }
  | { type: 'deal_started'; player: PlayerId; dealNumber: number; dealer: PlayerId }
  | { type: 'card_played'; player: PlayerId; dealNumber: number; card: Card }
  | {
      type: 'deal_done'
      dealNumber: number
      points: Record<PlayerId, number>
      cardPoints: Record<PlayerId, number>
      tricks: Record<PlayerId, number>
      trump: Suit | null
      capot: PlayerId | null
      totals: Record<PlayerId, number>
    }
  | { type: 'game_over'; totals: Record<PlayerId, number>; winners: PlayerId[] }
  | { type: 'cancelled'; player: PlayerId; switchedTo?: string }
)
type NewEncEvent = EncEvent extends infer E ? (E extends unknown ? Omit<E, 'seq' | 'at'> : never) : never

export const TARGETS = [500, 1000] as const

export const encRef = (code: string, c: Client = mainClient) => doc(c.db, 'enculettes', code)
const handRef = (code: string, p: PlayerId, c: Client) => doc(c.db, 'enculettes', code, 'hands', p)
const dealRef = (code: string, n: number, c: Client) => doc(c.db, 'enculettes', code, 'deals', String(n))
const eventsRef = (code: string, c: Client) => collection(c.db, 'enculettes', code, 'events')
const gameRefCoinche = (code: string, c: Client) => doc(c.db, 'games', code)

/** Firestore errors that mean "someone wrote first": a fresh attempt reads the new state. */
const CONCURRENT_CODES = new Set(['permission-denied', 'aborted', 'failed-precondition'])
const ATTEMPTS = 6

/**
 * Runs a transaction, again when a concurrent write beat it.
 *
 * The rules check each write against the document as it is at commit time. A write
 * computed from a state that has just moved (two players joining at once, two clicks on
 * « Distribuer ») is refused as `permission-denied`, before Firestore can replay the
 * transaction by itself. A new attempt reads the new state. An error of the game itself
 * (a full table, a card out of turn) is a plain `Error`, thrown at once.
 */
async function transact<T>(c: Client, update: (tx: Transaction) => Promise<T>): Promise<T> {
  let last: unknown
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      return await runTransaction(c.db, update)
    } catch (e) {
      const code = (e as { code?: unknown }).code
      if (typeof code !== 'string' || !CONCURRENT_CODES.has(code)) throw e
      last = e
      // Growing wait with some randomness: two clients refused together must not retry in step.
      await new Promise((r) => setTimeout(r, Math.min(800, 50 * 2 ** attempt) + Math.random() * 60))
    }
  }
  throw last
}

/** Un événement de plus au journal, dans la transaction en cours ; renvoie le nouveau numéro. */
function logEvent(tx: Transaction, code: string, g: EncDoc, events: NewEncEvent[], c: Client): number {
  let seq = g.eventSeq
  for (const e of events) {
    seq += 1
    tx.set(doc(eventsRef(code, c)), { ...e, seq, at: Date.now() })
  }
  return seq
}

/** L'état de la donne en cours, rejoué depuis les cartes posées. */
export function dealOf(g: EncDoc): DealState | null {
  if (!g.seating || !g.dealer || g.dealNumber === 0) return null
  return g.plays.reduce((s, p) => applyPlayed(s, p.player, p.card), newDeal(g.seating, g.dealer))
}

/** Le hasard des places, injectable pour les tests. */
function shuffleSeating(players: PlayerId[], random: () => number): Seating3 {
  const out = [...players]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out as unknown as Seating3
}

/** Writes a new enculette in the transaction: its creator alone in the lobby. */
function writeNewEnculette(
  tx: Transaction,
  code: string,
  creator: PlayerId,
  uid: string,
  target: number,
  c: Client,
): void {
  const g: EncDoc = {
    seats: { [creator]: { uid } },
    seatedUids: [uid],
    creatorId: creator,
    seating: null,
    dealer: null,
    phase: 'lobby',
    dealNumber: 0,
    plays: [],
    totals: {},
    history: [],
    target,
    winners: [],
    eventSeq: 0,
    createdAt: serverTimestamp(),
  }
  tx.set(encRef(code, c), { ...g, eventSeq: 1 })
  logEvent(tx, code, g, [{ type: 'created', player: creator, target }], c)
}

/**
 * Crée une partie : son créateur y est assis. Le code est tiré parmi ceux qui ne sont pris
 * ni par une enculette ni par une coinche, pour qu'un code rejoint ne soit jamais ambigu.
 */
export async function createEnculette(
  creator: PlayerId,
  target = 1000,
  c: Client = mainClient,
): Promise<string> {
  const uid = await signIn(c)
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = newCode()
    const free = await transact(c, async (tx) => {
      if ((await tx.get(encRef(code, c))).exists()) return false
      if ((await tx.get(gameRefCoinche(code, c))).exists()) return false
      writeNewEnculette(tx, code, creator, uid, target, c)
      return true
    })
    if (free) return code
  }
  throw new Error('Impossible de trouver un code de partie libre')
}

/** The enculette offers fewer targets than the coinche: 1500 and 2000 fall back to 1000. */
const enculetteTarget = (target: number | undefined): number =>
  (TARGETS as readonly number[]).includes(target ?? 1000) ? (target ?? 1000) : 1000

/** Humans seated in a coinche lobby: bots do not follow to the enculette. */
const humansIn = (g: GameDoc): number => Object.values(g.seats).filter((s) => s && !s.bot).length

/**
 * Turns a coinche lobby into an enculette, from the lobby, before the first deal. One
 * transaction creates the enculette with the player alone in it, and cancels the coinche
 * lobby with a pointer to it (`switchedTo`): the others follow that pointer and join, and
 * so does a table link or an old code. Refused with more than three humans seated.
 *
 * Returns the enculette code; if someone switched first, the code they created.
 */
export async function switchLobbyToEnculette(
  code: string,
  player: PlayerId,
  c: Client = mainClient,
): Promise<string> {
  const uid = await signIn(c)
  for (let attempt = 0; attempt < 6; attempt++) {
    const next = newCode()
    const result = await transact(c, async (tx) => {
      const snap = await tx.get(gameRefCoinche(code, c))
      if (!snap.exists()) throw new Error(`Partie ${code} introuvable`)
      const g = snap.data() as GameDoc
      if (g.switchedTo) return g.switchedTo
      if (g.phase !== 'lobby' || g.dealNumber !== 0) throw new Error('La partie a déjà commencé')
      if (humansIn(g) > 3) throw new Error('L’enculette se joue à trois')
      if ((await tx.get(encRef(next, c))).exists()) return null
      if ((await tx.get(gameRefCoinche(next, c))).exists()) return null
      writeNewEnculette(tx, next, player, uid, enculetteTarget(g.target), c)
      const seq = (g.eventSeq ?? 0) + 1
      tx.update(gameRefCoinche(code, c), { phase: 'cancelled', eventSeq: seq, switchedTo: next })
      tx.set(doc(collection(c.db, 'games', code, 'events')), {
        type: 'game_cancelled',
        player,
        switchedTo: next,
        seq,
        at: Date.now(),
      })
      return next
    })
    if (result) return result
  }
  throw new Error('Impossible de trouver un code de partie libre')
}

/**
 * Turns an enculette lobby back into a coinche lobby, before the first deal: the coinche
 * is created with the player alone in it, then the enculette is cancelled with a pointer
 * to it. The coinche is created first (its creation takes several writes, which a
 * transaction cannot hold); if the enculette can no longer switch, it is cancelled.
 *
 * Returns the coinche code; if someone switched first, the code they created.
 */
export async function switchLobbyToCoinche(
  code: string,
  player: PlayerId,
  c: Client = mainClient,
): Promise<string> {
  const g = (await getDoc(encRef(code, c))).data() as EncDoc | undefined
  if (!g) throw new Error(`Partie ${code} introuvable`)
  if (g.switchedTo) return g.switchedTo
  if (g.phase !== 'lobby' || g.dealNumber !== 0) throw new Error('La partie a déjà commencé')
  const next = await createGame(player, null, player, c, { target: g.target })
  let kept: string
  try {
    kept = await transact(c, async (tx) => {
      const now = (await tx.get(encRef(code, c))).data() as EncDoc
      if (now.switchedTo) return now.switchedTo
      if (now.phase !== 'lobby' || now.dealNumber !== 0) throw new Error('La partie a déjà commencé')
      tx.update(encRef(code, c), { phase: 'cancelled', eventSeq: now.eventSeq + 1, switchedTo: next })
      logEvent(tx, code, now, [{ type: 'cancelled', player, switchedTo: next }], c)
      return next
    })
  } catch (e) {
    await cancelGame(next, player, c).catch(() => undefined)
    throw e
  }
  if (kept !== next) await cancelGame(next, player, c).catch(() => undefined)
  return kept
}

/** The enculette under this code, or null if there is none. */
export async function readEnculette(code: string, c: Client = mainClient): Promise<EncDoc | null> {
  await signIn(c)
  return ((await getDoc(encRef(code, c))).data() as EncDoc | undefined) ?? null
}

/**
 * Follows lobby switches from a code: a lobby that switched game points to the lobby that
 * replaced it, coinche or enculette. Returns the last code of the chain, the code itself
 * when nothing switched. A table link and an old code thus lead to the game being played.
 */
export async function followSwitches(code: string, c: Client = mainClient): Promise<string> {
  await signIn(c)
  let current = code
  for (let hop = 0; hop < 8; hop++) {
    const game = (await getDoc(gameRefCoinche(current, c))).data() as GameDoc | undefined
    const next = game ? game.switchedTo : (await readEnculette(current, c))?.switchedTo
    if (!next) return current
    current = next
  }
  return current
}

/** Une enculette existe-t-elle sous ce code ? Sert à l'accueil, qui ne sait pas quel jeu on rejoint. */
export async function isEnculette(code: string, c: Client = mainClient): Promise<boolean> {
  await signIn(c)
  return (await getDoc(encRef(code, c))).exists()
}

/**
 * Prend un siège. Le troisième arrivé complète la table : les places sont tirées au sort
 * et le premier donneur avec, dans la même transaction.
 */
export async function joinEnculette(
  code: string,
  player: PlayerId,
  c: Client = mainClient,
  random: () => number = Math.random,
): Promise<void> {
  const uid = await signIn(c)
  await transact(c, async (tx) => {
    const snap = await tx.get(encRef(code, c))
    if (!snap.exists()) throw new Error(`Partie ${code} introuvable`)
    const g = snap.data() as EncDoc
    const holder = g.seats[player]?.uid
    if (holder === uid) return
    if (holder) throw new Error('Ce siège est déjà pris')
    const seated = Object.keys(g.seats)
    if (seated.length >= 3) throw new Error('La table est complète')
    const seating = seated.length === 2 ? shuffleSeating([...seated, player], random) : null
    tx.update(encRef(code, c), {
      [`seats.${player}`]: { uid },
      seatedUids: arrayUnion(uid),
      lastSeat: player,
      ...(seating
        ? { seating, dealer: seating[0], totals: Object.fromEntries(seating.map((p) => [p, 0])) }
        : {}),
      eventSeq: g.eventSeq + (seating ? 2 : 1),
    })
    logEvent(
      tx,
      code,
      g,
      [
        { type: 'joined', player },
        ...(seating ? [{ type: 'seating_set' as const, seating, dealer: seating[0] }] : []),
      ],
      c,
    )
  })
}

/** La limite, au salon, avant la première donne. */
export async function setTarget(code: string, target: number, c: Client = mainClient): Promise<void> {
  await updateDoc(encRef(code, c), { target })
}

/**
 * Distribue la donne suivante : les trois mains privées, la donne scellée, le passage en
 * jeu et le journal, tout ou rien. La donne tourne vers la gauche. Une seule distribution
 * passe : la transaction vérifie que personne ne l'a faite entre-temps.
 */
export async function startDeal(
  code: string,
  player: PlayerId,
  c: Client = mainClient,
  random: () => number = Math.random,
): Promise<void> {
  await transact(c, async (tx) => {
    const snap = await tx.get(encRef(code, c))
    if (!snap.exists()) throw new Error(`Partie ${code} introuvable`)
    const g = snap.data() as EncDoc
    if (!g.seating || !g.dealer) throw new Error("La table n'est pas complète")
    if (g.phase !== 'lobby' && g.phase !== 'scoring') return
    const dealNumber = g.dealNumber + 1
    const dealer = g.dealNumber === 0 ? g.dealer : nextDealer(g.dealer, g.seating)
    const hands = dealHands(shuffled(random), dealer, g.seating)
    tx.set(dealRef(code, dealNumber, c), { hands, at: Date.now() })
    for (const p of g.seating) tx.set(handRef(code, p, c), { cards: hands[p] })
    tx.update(encRef(code, c), { phase: 'playing', dealNumber, dealer, plays: [], eventSeq: g.eventSeq + 1 })
    logEvent(tx, code, g, [{ type: 'deal_started', player, dealNumber, dealer }], c)
  })
}

/**
 * Pose une carte. Tout se joue dans la transaction : le moteur vérifie le tour et le coup
 * sur l'état relu ; au huitième pli, la donne se décompte, les totaux montent, et la
 * partie se termine si quelqu'un a dépassé la limite.
 */
export async function playEncCard(
  code: string,
  player: PlayerId,
  card: Card,
  c: Client = mainClient,
): Promise<void> {
  await transact(c, async (tx) => {
    const snap = await tx.get(encRef(code, c))
    if (!snap.exists()) throw new Error(`Partie ${code} introuvable`)
    const g = snap.data() as EncDoc
    if (g.phase !== 'playing') throw new Error("Ce n'est pas le moment de jouer")
    const hand = ((await tx.get(handRef(code, player, c))).data()?.cards ?? []) as Card[]
    const before = dealOf(g)!
    const after = play(before, player, card, hand) // lève IllegalPlay si le coup est interdit
    tx.set(handRef(code, player, c), { cards: hand.filter((h) => h !== card) })

    const events: NewEncEvent[] = [{ type: 'card_played', player, dealNumber: g.dealNumber, card }]
    const update: Partial<EncDoc> = { plays: [...g.plays, { player, card }] }
    if (isDealOver(after)) {
      const r = scoreDeal(after)
      const totals = Object.fromEntries(
        g.seating!.map((p) => [p, (g.totals[p] ?? 0) + r.points[p]]),
      ) as Record<PlayerId, number>
      const over = isGameOver(totals, g.target)
      update.totals = totals
      update.history = [
        ...g.history,
        {
          dealNumber: g.dealNumber,
          dealer: g.dealer!,
          points: r.points,
          tricks: r.tricks,
          trump: r.trump,
          capot: r.capot,
        },
      ]
      update.phase = over ? 'finished' : 'scoring'
      events.push({
        type: 'deal_done',
        dealNumber: g.dealNumber,
        points: r.points,
        cardPoints: r.cardPoints,
        tricks: r.tricks,
        trump: r.trump,
        capot: r.capot,
        totals,
      })
      if (over) {
        update.winners = winnersOf(totals)
        events.push({ type: 'game_over', totals, winners: update.winners })
      }
    }
    update.eventSeq = g.eventSeq + events.length
    tx.update(encRef(code, c), update)
    logEvent(tx, code, g, events, c)
  })
}

/** Annule la partie : plus personne n'y joue. */
export async function cancelEnculette(code: string, player: PlayerId, c: Client = mainClient): Promise<void> {
  await transact(c, async (tx) => {
    const snap = await tx.get(encRef(code, c))
    if (!snap.exists()) return
    const g = snap.data() as EncDoc
    if (g.phase === 'finished' || g.phase === 'cancelled') return
    tx.update(encRef(code, c), { phase: 'cancelled', eventSeq: g.eventSeq + 1 })
    logEvent(tx, code, g, [{ type: 'cancelled', player }], c)
  })
}

export const watchEnculette = (
  code: string,
  cb: (g: EncDoc | null) => void,
  onError: (e: unknown) => void,
  c: Client = mainClient,
) => onSnapshot(encRef(code, c), (s) => cb(s.exists() ? (s.data() as EncDoc) : null), onError)

export const watchEncHand = (
  code: string,
  player: PlayerId,
  cb: (cards: Card[]) => void,
  c: Client = mainClient,
) =>
  onSnapshot(
    handRef(code, player, c),
    (s) => cb((s.data()?.cards as Card[]) ?? []),
    (e) => console.warn('[enculette, main]', code, player, e),
  )

/** Le journal, dans l'ordre : pour l'archive et les statistiques (lot 4). */
export const encEventsQuery = (code: string, c: Client = mainClient) =>
  query(eventsRef(code, c), orderBy('seq'))
