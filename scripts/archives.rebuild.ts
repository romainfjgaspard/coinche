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
import { type Archive, buildArchive, endOf } from '../src/game/archive'
import type { Card } from '../src/game/cards'
import type { GameEvent } from '../src/game/events'
import { withoutUndone } from '../src/game/replay'
import { RULES } from '../src/game/rules'
import { EMULATOR, PROJECT, patiently, readAll, readEvents, readHands } from './firestoreReads'

const WRITE = process.env.ECRIRE === PROJECT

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
      console.log(
        `Projet ${PROJECT}${EMULATOR ? ' (émulateur)' : ''} — ${WRITE ? 'ÉCRITURE' : 'SIMULATION, rien ne sera écrit'}\n`,
      )
      const archives = (await readAll<Archive>('archives')).map((d) => d.data)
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
