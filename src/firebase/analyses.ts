/**
 * The card-by-card analyses and the summaries of the games, kept in the database: a deal
 * analysed once is analysed for everyone, and nobody has to wait for it again.
 *
 * Both are written once and the first write stands: the rules refuse any other. A refused
 * write is therefore one of two things. Either the same thing is already there, kept by
 * another device in the meantime: it is read and handed back. Or it could not be kept: the
 * error goes up to the screen, which says so. So does a write that gets no answer.
 */
import {
  type DocumentReference,
  type DocumentSnapshot,
  type QuerySnapshot,
  collection,
  doc,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { getDoc, getDocs, onSnapshot } from './meter'
import { type Client, mainClient } from './app'
import { ANALYSIS_VERSION } from '../game/analysisMethod'
import type { JudgedCard } from '../game/cardAnalysis'
import {
  type AnalysisDocument,
  analysisId,
  analysisIds,
  currentAnalyses,
  keptAnalyses,
} from '../game/keptAnalyses'
import type { PlayerId } from '../game/players'
import type { DealSummary, QualityTally } from '../game/playQuality'

/** Plain objects: Firestore refuses Vue's reactive proxies. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/**
 * How long a write may go without an answer. Offline, or with the daily quota spent, Firestore
 * neither accepts nor refuses it: it tries again for as long as the page is open.
 */
const ANSWER_MS = 30_000
class NoAnswer extends Error {}

function answered(write: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const silence = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NoAnswer(`no answer in ${ANSWER_MS} ms`)), ANSWER_MS)
  })
  return Promise.race([write, silence]).finally(() => clearTimeout(timer))
}

/**
 * Writes `mine`, or hands back what was already kept in its place; rejects when neither. A
 * write without an answer may still go through later: trying again then finds it kept.
 */
async function writeOnce<T>(
  mine: T,
  write: () => Promise<void>,
  readKept: () => Promise<T | null>,
): Promise<T> {
  try {
    await answered(write())
    return mine
  } catch (e) {
    const kept = e instanceof NoAnswer ? null : await readKept().catch(() => null)
    if (kept === null) throw e
    return kept
  }
}

/** A document as the server holds it: null when it is absent, or only written on this device. */
async function readFromServer(ref: DocumentReference): Promise<DocumentSnapshot | null> {
  const snap = await getDoc(ref)
  return snap.exists() && !snap.metadata.hasPendingWrites ? snap : null
}

export const analysesRef = (code: string, c: Client = mainClient) =>
  collection(c.db, 'games', code, 'analyses')

/** The analyses of the current version alone: those of another one are neither read nor paid for. */
const currentQuery = (code: string, c: Client) =>
  query(analysesRef(code, c), where('version', '==', ANALYSIS_VERSION))

const documentOf = (d: DocumentSnapshot): AnalysisDocument => ({
  id: d.id,
  data: d.data() as AnalysisDocument['data'],
})
const byDealOf = (snap: QuerySnapshot): Map<number, JudgedCard[]> =>
  currentAnalyses(snap.docs.filter((d) => !d.metadata.hasPendingWrites).map(documentOf))

/** The analyses kept for a game, by deal number. */
export async function readAnalyses(code: string, c: Client = mainClient): Promise<Map<number, JudgedCard[]>> {
  return byDealOf(await getDocs(currentQuery(code, c)))
}

/**
 * The analyses kept for a game, followed live: another player's arrives on its own. One that
 * this device is writing only shows once the server has taken it.
 */
export function watchAnalyses(
  code: string,
  cb: (byDeal: Map<number, JudgedCard[]>) => void,
  c: Client = mainClient,
): () => void {
  return onSnapshot(
    currentQuery(code, c),
    (snap) => cb(byDealOf(snap)),
    (e) => console.warn('[analyses]', code, e),
  )
}

/** The analysis kept for a deal, under any of its ids; null when there is none. */
async function readAnalysis(code: string, deal: number, c: Client): Promise<JudgedCard[] | null> {
  for (const id of analysisIds(deal)) {
    const snap = await readFromServer(doc(analysesRef(code, c), id))
    if (snap) return keptAnalyses([documentOf(snap)]).analyses[0]?.judged ?? null
  }
  return null
}

/**
 * Keeps the analysis of a deal and returns the one that is kept: this one, or the one another
 * device had kept first. Rejects when there is neither.
 */
export function saveAnalysis(
  code: string,
  dealNumber: number,
  judged: JudgedCard[],
  by: PlayerId,
  c: Client = mainClient,
): Promise<JudgedCard[]> {
  const mine = plain(judged)
  return writeOnce(
    mine,
    () =>
      setDoc(doc(analysesRef(code, c), analysisId(dealNumber)), {
        judged: mine,
        version: ANALYSIS_VERSION,
        by,
        at: serverTimestamp(),
      }),
    () => readAnalysis(code, dealNumber, c),
  )
}

/**
 * The summary of a fully analysed game: per player, the quality of their cards. The global
 * stats read one summary per game instead of every deal's analysis. One document per game
 * and method version (`{code}-v{version}`), written once, by any signed-in device once the
 * game is finished.
 */
export interface AnalysisSummary {
  code: string
  version: number
  /** Raw player ids, bots by their own seat */
  players: Record<PlayerId, QualityTally>
  /** The analysed deals the summary adds up */
  deals: number
  /** The figures of each of those deals; a summary may lack them */
  byDeal?: DealSummary[]
}

const summariesRef = (c: Client) => collection(c.db, 'analysisSummaries')

/** The summaries of the current method version: one read per analysed game. */
export async function readAnalysisSummaries(c: Client = mainClient): Promise<AnalysisSummary[]> {
  const snap = await getDocs(query(summariesRef(c), where('version', '==', ANALYSIS_VERSION)))
  return snap.docs.map((d) => d.data() as AnalysisSummary)
}

/**
 * Keeps the summary of a game and returns the one that is kept: this one, or the one another
 * device had kept first. Rejects when there is neither.
 */
export function saveAnalysisSummary(
  summary: Omit<AnalysisSummary, 'version'>,
  c: Client = mainClient,
): Promise<AnalysisSummary> {
  const mine: AnalysisSummary = plain({ ...summary, version: ANALYSIS_VERSION })
  const ref = doc(summariesRef(c), `${summary.code}-v${ANALYSIS_VERSION}`)
  return writeOnce(
    mine,
    () => setDoc(ref, { ...mine, at: serverTimestamp() }),
    async () => ((await readFromServer(ref))?.data() as AnalysisSummary | undefined) ?? null,
  )
}
