/**
 * A finished game read back, for its "Partie" view in the statistics: its journal (without
 * the bids and cards taken back on a vote), its game document (seating, target, scores, and
 * who sat where, to find the reader's team and whether this device may keep an analysis)
 * and the analyses already kept.
 *
 * The rules open the journal and the analyses of a finished game to any signed-in device
 * (docs/SECURITE.md). The journal goes through `readJournal`, whose cache this tab shares
 * with the game it plays: a game finished here costs nothing more to read. What is read is
 * kept for the whole session, since a finished game no longer changes; a failed read is
 * forgotten, so that opening the game again retries it.
 *
 * Cost of a first opening: one read for the game, one per event of the journal (about 50 per
 * deal: 553 for a game of 11 deals), one per kept analysis (at least one). An unfinished
 * game costs the read of the game alone.
 */
import { getDocs, getDoc } from './meter'
import { type Client, mainClient } from './app'
import { type GameDoc, gameRef, readJournal, signIn } from './game'
import { analysesRef, ANALYSIS_VERSION, saveAnalysis } from './analyses'
import type { GameEvent } from '../game/events'
import type { JudgedCard } from '../game/cardAnalysis'
import type { PlayerId } from '../game/players'
import type { PlayedGame } from '../game/gameView'
import { withoutUndone } from '../game/undo'

export interface GameReadBack {
  events: GameEvent[]
  game: PlayedGame
  /** The analyses kept for the game, by deal number */
  analyses: Map<number, JudgedCard[]>
  /** This device's account */
  uid: string
}

/**
 * Why a game could not be read: refused by the rules, not finished (it is followed at its
 * table, and is not kept), or anything else (network, quota, a game that does not exist).
 */
export class ReadBackError extends Error {
  readonly kind: 'refused' | 'unfinished' | 'failed'
  constructor(kind: ReadBackError['kind']) {
    super(kind)
    this.kind = kind
  }
}

const read = new Map<string, Promise<GameReadBack>>()

const keyOf = (code: string, c: Client): string => `${c.app.name}|${code}`

/** The finished game, read once per session. Rejects with a `ReadBackError`. */
export function readGameBack(code: string, c: Client = mainClient): Promise<GameReadBack> {
  const key = keyOf(code, c)
  let pending = read.get(key)
  if (!pending) {
    pending = load(code, c)
    read.set(key, pending)
    pending.catch(() => read.delete(key))
  }
  return pending
}

async function load(code: string, c: Client): Promise<GameReadBack> {
  try {
    const uid = await signIn(c)
    // The game first: an unfinished one is not read further (its journal is closed to a
    // device that is not seated, and is followed at its table by one that is).
    const g = (await getDoc(gameRef(code, c))).data() as GameDoc | undefined
    if (!g?.seating) throw new ReadBackError('failed')
    if (g.phase !== 'finished') throw new ReadBackError('unfinished')
    const [journal, kept] = await Promise.all([readJournal(code, c), getDocs(analysesRef(code, c))])
    const analyses = new Map<number, JudgedCard[]>()
    for (const d of kept.docs) {
      const data = d.data() as { judged?: JudgedCard[]; version?: number }
      if (data.version === ANALYSIS_VERSION && Array.isArray(data.judged))
        analyses.set(Number(d.id), data.judged)
    }
    const played = { seating: g.seating, seats: g.seats, target: g.target, blitz: g.blitz, scores: g.scores }
    return { events: withoutUndone(journal), game: played, analyses, uid }
  } catch (e) {
    if (e instanceof ReadBackError) throw e
    console.warn('[relue]', code, e)
    throw new ReadBackError((e as { code?: string }).code === 'permission-denied' ? 'refused' : 'failed')
  }
}

/**
 * Keeps the analysis of a deal of a finished game, computed on a device that sat at it, and
 * adds it to what this session has read, so that it shows at once.
 */
export async function keepAnalysis(
  code: string,
  dealNumber: number,
  judged: JudgedCard[],
  by: PlayerId,
  c: Client = mainClient,
): Promise<void> {
  const known = await read.get(keyOf(code, c))?.catch(() => null)
  known?.analyses.set(dealNumber, judged)
  await saveAnalysis(code, dealNumber, judged, by, c)
}
