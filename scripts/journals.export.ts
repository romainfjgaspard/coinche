/**
 * Brings the played deals out of the database, **without writing anything there**: who sat
 * where, what each one announced, the cards in the order they fell, the belotes declared and
 * the outcome. It is what the analysis needs to be tuned and checked on real players rather
 * than on bots: the hands come back from the cards played (`src/game/review.ts`).
 * `scripts/__tests__/readOnly.test.ts` checks that no write is named here.
 *
 * Only the events of the deals are kept: no chat, no arrival, no thinking time.
 *
 * The result goes to `prod-journals-<date>.json` (ignored by git: real games), in the folder
 * it runs from.
 *
 * Real database, from Google Cloud Shell (signed in to the project's account, no key):
 *   npm run journals:export
 * Emulator (npm run emu, with games in it):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PROJECT=demo-coinche npm run journals:export
 */
import { writeFileSync } from 'node:fs'
import { describe, it } from 'vitest'
import type { GameEvent } from '../src/game/events'
import type { Seating } from '../src/game/players'
import { withoutUndone } from '../src/game/replay'
import { EMULATOR, PROJECT, readAll, readEvents } from './firestoreReads'

/** Games read at the same time: more would only pile up requests that Cloud Shell drops. */
const LANES = 4

/** What a deal is made of, from its hands to its count. */
const OF_A_DEAL: ReadonlySet<GameEvent['type']> = new Set([
  'deal_started',
  'bid',
  'coinche',
  'surcoinche',
  'contract_set',
  'card_played',
  'belote_declared',
  'trick_done',
  'deal_done',
  'deal_cancelled',
])

interface ExportedGame {
  code: string
  phase: string
  target?: number
  seating: Seating
  events: GameEvent[]
}

/** An event without the time its player took: how fast someone plays is not needed here. */
function withoutTime(event: GameEvent): GameEvent {
  const copy: GameEvent & { thinkMs?: number } = { ...event }
  delete copy.thinkMs
  return copy
}

async function readGames(): Promise<ExportedGame[]> {
  const games = await readAll<
    Omit<ExportedGame, 'code' | 'events' | 'seating'> & { seating: Seating | null; dealNumber: number }
  >('games')
  const waiting = games.filter((g) => g.data.dealNumber > 0 && g.data.seating)
  console.log(`${waiting.length} parties commencées à lire…`)
  const read: ExportedGame[] = []
  const lane = async (): Promise<void> => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { id: code, data } = next
      const events = withoutUndone(await readEvents(code)).filter((e) => OF_A_DEAL.has(e.type))
      read.push({
        code,
        phase: data.phase,
        target: data.target,
        seating: data.seating!,
        events: events.map(withoutTime),
      })
    }
  }
  await Promise.all(Array.from({ length: LANES }, lane))
  return read.sort((a, b) => a.code.localeCompare(b.code))
}

describe('export des donnes jouées, en lecture seule', () => {
  it(
    PROJECT + (EMULATOR ? ' (émulateur)' : ''),
    async () => {
      console.log(
        `Projet ${PROJECT}${EMULATOR ? ' (émulateur)' : ''} : LECTURE SEULE, rien ne sera écrit en base`,
      )
      const games = await readGames()
      const count = (type: GameEvent['type']): number =>
        games.reduce((n, g) => n + g.events.filter((e) => e.type === type).length, 0)
      console.log(
        `${games.length} parties, ${count('deal_done')} donnes décomptées, ${count('bid')} prises de parole, ${count('card_played')} cartes`,
      )
      const now = new Date().toISOString()
      const file = `prod-journals-${now.replace(/[:.]/g, '-')}.json`
      writeFileSync(file, JSON.stringify({ project: PROJECT, at: now, games }))
      console.log(`Tout est dans ${file}`)
    },
    30 * 60 * 1000,
  )
})
