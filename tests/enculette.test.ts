/**
 * L'enculette contre l'émulateur, à travers le vrai code de `src/firebase/enculette.ts` :
 * trois comptes distincts créent, rejoignent et jouent une partie jusqu'au bout ; les
 * règles Firestore refusent de lire la main d'un autre, de jouer hors de son tour, de
 * s'asseoir à quatre ou de réécrire le journal.
 * Lancement : npm run test:rules
 */
import { beforeAll, describe, expect, it } from 'vitest'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { type Client, makeClient } from '../src/firebase/app'
import {
  type EncDoc,
  type EncEvent,
  createEnculette,
  dealOf,
  encRef,
  isEnculette,
  joinEnculette,
  playEncCard,
  setTarget,
  startDeal,
} from '../src/firebase/enculette'
import { signIn } from '../src/firebase/game'
import type { Card } from '../src/game/cards'
import { currentPlayer, playable } from '../src/enculette/engine'

const PLAYERS = ['romain', 'benel', 'viv'] as const
let clients: Record<string, Client>
let code: string

const read = async (c: Client = clients.romain): Promise<EncDoc> =>
  (await getDoc(encRef(code, c))).data() as EncDoc
const handOf = async (p: string): Promise<Card[]> =>
  ((await getDoc(doc(clients[p].db, 'enculettes', code, 'hands', p))).data()?.cards ?? []) as Card[]

beforeAll(async () => {
  clients = {}
  for (const p of PLAYERS) {
    clients[p] = await makeClient(`enc-${p}`)
    await signIn(clients[p])
  }
  code = await createEnculette('romain', 1000, clients.romain)
  await setTarget(code, 500, clients.romain)
  await joinEnculette(code, 'benel', clients.benel)
  await joinEnculette(code, 'viv', clients.viv)
}, 30_000)

describe('le salon', () => {
  it('reconnaît une enculette à son code', async () => {
    expect(await isEnculette(code, clients.viv)).toBe(true)
  })

  it('assoit trois joueurs et tire les places', async () => {
    const g = await read()
    expect(Object.keys(g.seats).sort()).toEqual([...PLAYERS].sort())
    expect([...g.seating!].sort()).toEqual([...PLAYERS].sort())
    expect(g.dealer).toBe(g.seating![0])
    expect(g.target).toBe(500)
  })

  it('refuse un inconnu qui s’assoit en écrivant directement la partie', async () => {
    const intruder = await makeClient('enc-pirate')
    const uid = await signIn(intruder)
    await expect(
      updateDoc(encRef(code, intruder), { 'seats.roux': { uid }, lastSeat: 'roux', eventSeq: 99 }),
    ).rejects.toThrow()
    await expect(getDoc(doc(intruder.db, 'enculettes', code, 'hands', 'romain'))).rejects.toThrow()
  })

  it('refuse un quatrième joueur', async () => {
    const intruder = await makeClient('enc-intrus')
    await signIn(intruder)
    await expect(joinEnculette(code, 'roux', intruder)).rejects.toThrow()
  })
})

describe('la partie', () => {
  it('distribue huit cartes à chacun, chacun ne voyant que la sienne', async () => {
    await startDeal(code, 'romain', clients.romain)
    const g = await read()
    expect(g.phase).toBe('playing')
    expect(g.dealNumber).toBe(1)
    for (const p of PLAYERS) expect(await handOf(p)).toHaveLength(8)
    await expect(getDoc(doc(clients.romain.db, 'enculettes', code, 'hands', 'benel'))).rejects.toThrow()
    // La donne distribuée reste scellée tant que la partie n'est pas finie.
    await expect(getDoc(doc(clients.romain.db, 'enculettes', code, 'deals', '1'))).rejects.toThrow()
  })

  it('refuse un coup hors de son tour', async () => {
    const g = await read()
    const next = currentPlayer(dealOf(g)!)!
    const other = PLAYERS.find((p) => p !== next)!
    const [card] = await handOf(other)
    await expect(playEncCard(code, other, card, clients[other])).rejects.toThrow()
  })

  it('refuse de réécrire le journal ou de détruire la partie', async () => {
    const events = await getDocs(query(collectionOfEvents(clients.romain), orderBy('seq')))
    const first = events.docs[0].ref
    await expect(updateDoc(doc(clients.romain.db, first.path), { player: 'viv' })).rejects.toThrow()
    await expect(deleteDoc(encRef(code, clients.romain))).rejects.toThrow()
    await expect(
      setDoc(doc(clients.romain.db, 'enculettes', code, 'hands', 'benel'), { cards: [] }),
    ).rejects.toThrow()
  })

  it('se joue jusqu’au bout : la limite dépassée, le moins de points gagne', async () => {
    for (let guard = 0; guard < 40; guard++) {
      let g = await read()
      if (g.phase === 'finished') break
      if (g.phase === 'scoring') {
        await startDeal(code, 'benel', clients.benel)
        continue
      }
      while (g.phase === 'playing') {
        const p = currentPlayer(dealOf(g)!)!
        const hand = await handOf(p)
        const [card] = playable(dealOf(g)!, hand)
        await playEncCard(code, p, card, clients[p])
        g = await read()
      }
    }
    const g = await read()
    expect(g.phase).toBe('finished')
    expect(Object.values(g.totals).some((t) => t > 500)).toBe(true)
    const min = Math.min(...Object.values(g.totals))
    expect(g.winners.every((w) => g.totals[w] === min)).toBe(true)
    // Chaque donne : 162 points (130 sans coupe, 100 sur un capot).
    for (const d of g.history) {
      const total = Object.values(d.points).reduce((a, b) => a + b, 0)
      expect([162, 130, 100]).toContain(total)
    }
    // Le journal garde tout : une carte par coup, un décompte par donne, la fin.
    const events = (await getDocs(query(collectionOfEvents(clients.viv), orderBy('seq')))).docs.map(
      (d) => d.data() as EncEvent,
    )
    expect(events.filter((e) => e.type === 'card_played')).toHaveLength(24 * g.dealNumber)
    expect(events.filter((e) => e.type === 'deal_done')).toHaveLength(g.dealNumber)
    expect(events.at(-1)?.type).toBe('game_over')
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1))
    // La partie finie, les donnes distribuées s'ouvrent.
    expect((await getDoc(doc(clients.viv.db, 'enculettes', code, 'deals', '1'))).exists()).toBe(true)
  }, 120_000)
})

function collectionOfEvents(c: Client) {
  return collection(c.db, 'enculettes', code, 'events')
}
