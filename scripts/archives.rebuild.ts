/**
 * Rebuilds the archives from the journal of each game.
 *
 * An archive is only a summary of the journal (`games/{code}/events`), which keeps
 * everything. When the archive learns to count something new (the tricks, the deal
 * summary, the desperate coinches, the tens taken under a finesse…), this script rebuilds
 * every archive with the code of the app, so that the older games benefit too. What does
 * not come from the journal is kept as it is: seating, bots, target, blitz, evening, and
 * the time the archive was first written.
 *
 * By default **nothing is written**: the script shows what would change, archive by
 * archive. An archive whose score, winner or number of deals the journal does not give
 * back is left aside. Before writing, it saves a copy of every archive in
 * `archives-sauvegarde-<date>.json` (ignored by git), in the folder it runs from.
 *
 * Real database, from Google Cloud Shell (signed in to the project's account, no key):
 *   git clone https://github.com/romainfjgaspard/coinche && cd coinche && npm ci
 *   npm run archives:recalcul                                   # simulation
 *   ECRIRE=coinche-e708b npm run archives:recalcul              # writing
 * Emulator (npm run emu, then npm run seed:stats for real games with their journals):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PROJECT=demo-coinche npm run archives:recalcul
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PROJECT=demo-coinche ECRIRE=demo-coinche npm run archives:recalcul
 * ECRIRE must name the project being written, so that a write never lands on the wrong one.
 */
import { writeFileSync } from 'node:fs'
import { describe, it } from 'vitest'
import { initializeApp } from 'firebase-admin/app'
import { type Firestore, type QuerySnapshot, getFirestore } from 'firebase-admin/firestore'
import { type Archive, buildArchive, endOf } from '../src/game/archive'
import type { Card } from '../src/game/cards'
import type { GameEvent } from '../src/game/events'
import { withoutUndone } from '../src/game/replay'
import { RULES } from '../src/game/rules'

const PROJECT = process.env.PROJECT ?? 'coinche-e708b'
const EMULATOR = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
const WRITE = process.env.ECRIRE === PROJECT

let clients = 0

/** Un client neuf, avec ses propres connexions. */
function connect(): Firestore {
  clients += 1
  const db = getFirestore(initializeApp({ projectId: PROJECT }, `recalcul-${clients}`))
  // REST plutôt que gRPC : dans Cloud Shell, une requête gRPC peut rester pendue 300 s.
  // L'émulateur, lui, ne parle REST qu'avec des identifiants Google : on y garde gRPC.
  db.settings({ ignoreUndefinedProperties: true, ...(EMULATOR ? {} : { preferRest: true }) })
  return db
}

let db: Firestore

const TIMEOUT_S = 30
const ATTEMPTS = 10

/**
 * Une requête qui ne répond pas en 30 s est abandonnée et relancée, jusqu'à 10 fois.
 * Dans Cloud Shell, une requête peut rester pendue sans jamais échouer, et la relancer sur le
 * même client échoue souvent aussi (connexion morte gardée en réserve) : chaque nouvel essai
 * part d'un client neuf.
 */
async function patiently<T>(label: string, run: (db: Firestore) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label} : pas de réponse en ${TIMEOUT_S} s`)),
        TIMEOUT_S * 1000,
      )
    })
    try {
      return await Promise.race([run(db), timeout])
    } catch (e) {
      if (attempt === ATTEMPTS) throw e
      console.log(
        `   ${e instanceof Error ? e.message : String(e)}, nouvel essai (${attempt + 1}/${ATTEMPTS})…`,
      )
      db = connect()
    } finally {
      clearTimeout(timer)
    }
  }
}

/** Le journal d'une partie, par paquets : une grosse lecture d'un coup peut expirer. */
async function readEvents(code: string): Promise<GameEvent[]> {
  const events: GameEvent[] = []
  let last: number | null = null
  for (;;) {
    const after: number | null = last
    const snap = await patiently(`${code}, journal après ${events.length}`, (db): Promise<QuerySnapshot> => {
      const q = db.collection('games').doc(code).collection('events').orderBy('seq').limit(300)
      return (after === null ? q : q.startAfter(after)).get()
    })
    const page = snap.docs.map((d) => d.data() as GameEvent)
    events.push(...page)
    if (page.length < 300) return events
    last = page[page.length - 1].seq
  }
}

async function readHands(code: string): Promise<Record<number, Record<string, Card[]>>> {
  const snap = await patiently(`${code}, mains`, (db) =>
    db.collection('games').doc(code).collection('deals').get(),
  )
  return Object.fromEntries(
    snap.docs.map((d) => [Number(d.id), (d.data().hands ?? {}) as Record<string, Card[]>]),
  )
}

/** La nouvelle archive : le journal recalculé, et ce qui ne s'y trouve pas, repris de l'ancienne. */
function rebuild(old: Archive, events: GameEvent[], hands: Record<number, Record<string, Card[]>>): Archive {
  return {
    ...buildArchive(
      old.code,
      withoutUndone(events),
      old.seating,
      hands,
      old.bots ?? [],
      old.target ?? RULES.target,
    ),
    finishedAt: old.finishedAt,
    ...(old.target !== undefined ? { target: old.target } : {}),
    ...(old.blitz !== undefined ? { blitz: old.blitz } : {}),
    ...(old.evening !== undefined ? { evening: old.evening } : {}),
  }
}

/** Ce qui change, en lignes lisibles : un nombre qui bouge, un champ qui apparaît. */
function changes(old: Archive, next: Archive): string[] {
  const out: string[] = []
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const describe = (v: unknown) =>
    Array.isArray(v) ? `${v.length} élément(s)` : typeof v === 'object' && v !== null ? '{…}' : String(v)
  const compare = (path: string, a: Record<string, unknown>, b: Record<string, unknown>) => {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (same(a[k], b[k])) continue
      if (a[k] === undefined) out.push(`+ ${path}${k} : ${describe(b[k])}`)
      else if (b[k] === undefined) out.push(`- ${path}${k}`)
      else if (typeof a[k] === 'number' || typeof b[k] === 'number')
        out.push(`~ ${path}${k} : ${a[k]} → ${b[k]}`)
      else out.push(`~ ${path}${k}`)
    }
  }
  const { players: op, ...oRest } = old
  const { players: np, ...nRest } = next
  compare('', oRest as Record<string, unknown>, nRest as Record<string, unknown>)
  for (const p of Object.keys(np)) {
    compare(
      `${p}.`,
      (op[p] ?? {}) as unknown as Record<string, unknown>,
      np[p] as unknown as Record<string, unknown>,
    )
  }
  return out
}

describe('recalcul des archives', () => {
  it(
    PROJECT + (EMULATOR ? ' (émulateur)' : ''),
    async () => {
      db = connect()
      console.log(
        `Projet ${PROJECT}${EMULATOR ? ' (émulateur)' : ''} — ${WRITE ? 'ÉCRITURE' : 'SIMULATION, rien ne sera écrit'}\n`,
      )
      const archives = (await patiently('archives', (db) => db.collection('archives').get())).docs.map(
        (d) => d.data() as Archive,
      )
      const next: Archive[] = []
      let skipped = 0
      for (const old of archives) {
        console.log(`${old.code} : lecture du journal…`)
        const events = await readEvents(old.code)
        const doc = rebuild(old, events, await readHands(old.code))
        // Garde-fou : le journal doit redonner le même résultat que l'archive.
        const mismatch =
          events.length === 0 ||
          !doc.scores.every((s, i) => s === old.scores[i]) ||
          doc.winner !== old.winner ||
          doc.deals !== old.deals
        const lines = changes(old, doc)
        console.log(
          `${old.code} (${new Date(endOf(old)).toLocaleDateString('fr-FR')}) : ${mismatch ? '⚠ LAISSÉE DE CÔTÉ' : lines.length ? `${lines.length} changement(s)` : 'inchangée'}`,
        )
        if (mismatch) {
          console.log(
            `   journal : ${events.length} événements, score ${doc.scores.join('-')}, ${doc.deals} donnes ; archive : score ${old.scores.join('-')}, ${old.deals} donnes`,
          )
          skipped += 1
          continue
        }
        for (const l of lines) console.log(`   ${l}`)
        if (lines.length) next.push(doc)
      }
      console.log(
        `\n${archives.length} archives : ${next.length} ${WRITE ? 'à réécrire' : 'changeraient'}, ${skipped} laissée(s) de côté.`,
      )
      if (!WRITE) {
        const emulator = EMULATOR
          ? `FIRESTORE_EMULATOR_HOST=${process.env.FIRESTORE_EMULATOR_HOST} PROJECT=${PROJECT} `
          : ''
        if (next.length) console.log(`Pour écrire : ${emulator}ECRIRE=${PROJECT} npm run archives:recalcul`)
        return
      }
      const backup = `archives-sauvegarde-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
      writeFileSync(backup, JSON.stringify(archives, null, 1))
      console.log(`Copie des archives d'avant : ${backup}`)
      // Réécrire la même archive deux fois ne change rien : relancer une écriture est sans risque.
      for (const doc of next)
        await patiently(`${doc.code}, écriture`, (db) => db.collection('archives').doc(doc.code).set(doc))
      console.log(`${next.length} archive(s) réécrite(s).`)
    },
    30 * 60 * 1000,
  )
})
