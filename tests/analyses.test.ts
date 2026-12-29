/**
 * The analyses and the summaries of the games as the app keeps them, against the emulator:
 * one analysis per deal and per version of the method, those already kept under the bare
 * number of their deal still read, and a refused write that is never passed over in silence.
 * Run: npm run test:rules
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import {
  analysesRef,
  readAnalyses,
  readAnalysisSummaries,
  saveAnalysis,
  saveAnalysisSummary,
  watchAnalyses,
} from '../src/firebase/analyses'
import { mainClient } from '../src/firebase/app'
import { type GameDoc, createGame, deal, gameRef, setOptions, signIn, takeSeat } from '../src/firebase/game'
import { keepAnalysis, readGameBack } from '../src/firebase/readBack'
import { ANALYSIS_VERSION } from '../src/game/analysisMethod'
import type { JudgedCard } from '../src/game/cardAnalysis'
import { analysisId } from '../src/game/keptAnalyses'
import { PLAYER_IDS } from '../src/game/players'
import { summarizeGame } from '../src/game/playQuality'

const REFUSED = { code: 'permission-denied' }

/** An analysis of one card, told apart by its odds. */
const judged = (odds: number): JudgedCard[] => [
  {
    trick: 1,
    player: 'viv',
    card: 'Ah',
    quality: 'best',
    oddsLoss: 0,
    pointsLoss: 0,
    bestOption: null,
    oddsAfter: odds,
    options: [
      { card: 'Ah', odds, points: 80 },
      { card: '7h', odds: 10, points: 60 },
    ],
  },
]
const oddsIn = (analyses: Map<number, JudgedCard[]>): Record<number, number> =>
  Object.fromEntries([...analyses].map(([n, cards]) => [n, cards[0].oddsAfter]))

const seat = async (code: string): Promise<void> => {
  for (const p of PLAYER_IDS.filter((p) => p !== 'benel')) await takeSeat(code, p)
}
/** A game in progress, one account at the four seats. */
async function newGame(): Promise<string> {
  const code = await createGame('benel')
  await seat(code)
  return code
}
/** A finished game: at 500, one deal can pass the target, whatever its journal says. */
async function finishedGame(): Promise<string> {
  const code = await newGame()
  await setOptions(code, { target: 500 })
  await deal(code)
  const g = (await getDoc(gameRef(code))).data() as GameDoc
  await updateDoc(gameRef(code), { eventSeq: g.eventSeq + 1, phase: 'finished', scores: [510, 0] })
  return code
}
/** Written as a page that keeps version 1 under the bare number of the deal does. */
const keepUnderBareId = (code: string, n: number, cards: JudgedCard[], by = 'benel') =>
  setDoc(doc(analysesRef(code), String(n)), { judged: cards, version: 1, by, at: serverTimestamp() })

beforeAll(async () => {
  await signIn()
})

describe('an analysis kept', () => {
  it('is written under its deal and its version, and followed live once it is kept', async () => {
    const code = await newGame()
    const seen: Record<number, number>[] = []
    const stop = watchAnalyses(code, (byDeal) => seen.push(oddsIn(byDeal)))
    await expect(saveAnalysis(code, 1, judged(60), 'viv')).resolves.toEqual(judged(60))
    await expect.poll(() => seen.at(-1)).toEqual({ 1: 60 })
    stop()
    const kept = await getDoc(doc(analysesRef(code), analysisId(1)))
    expect(kept.data()).toMatchObject({ version: ANALYSIS_VERSION, by: 'viv' })
  }, 30_000)

  it('is never shown while the server has not taken it', async () => {
    const code = await newGame()
    const seen: Record<number, number>[] = []
    const stop = watchAnalyses(code, (byDeal) => seen.push(oddsIn(byDeal)))
    await expect.poll(() => seen.length).toBeGreaterThan(0)
    // Nobody named « nobody » sits at the table: refused.
    await expect(saveAnalysis(code, 1, judged(60), 'nobody')).rejects.toMatchObject(REFUSED)
    await new Promise((r) => setTimeout(r, 300))
    stop()
    expect(seen.every((s) => Object.keys(s).length === 0)).toBe(true)
  }, 30_000)

  it('already kept, comes back as the first one wrote it', async () => {
    const code = await newGame()
    await saveAnalysis(code, 1, judged(60), 'viv')
    await expect(saveAnalysis(code, 1, judged(20), 'roux')).resolves.toEqual(judged(60))
    expect(oddsIn(await readAnalyses(code))).toEqual({ 1: 60 })
  }, 30_000)
})

describe.runIf(ANALYSIS_VERSION === 1)('an analysis kept under the bare number of its deal', () => {
  it('is read, followed live, and stands against a second one', async () => {
    const code = await newGame()
    await keepUnderBareId(code, 1, judged(60))
    await saveAnalysis(code, 2, judged(40), 'viv')
    expect(oddsIn(await readAnalyses(code))).toEqual({ 1: 60, 2: 40 })
    const seen: Record<number, number>[] = []
    const stop = watchAnalyses(code, (byDeal) => seen.push(oddsIn(byDeal)))
    await expect.poll(() => seen.at(-1)).toEqual({ 1: 60, 2: 40 })
    stop()
    await expect(saveAnalysis(code, 1, judged(20), 'roux')).resolves.toEqual(judged(60))
    expect(oddsIn(await readAnalyses(code))).toEqual({ 1: 60, 2: 40 })
  }, 30_000)
})

describe('an analysis of another version', () => {
  it('stays in the database, unread', async () => {
    const code = await newGame()
    const other = ANALYSIS_VERSION + 1
    await setDoc(doc(analysesRef(code), analysisId(1, other)), {
      judged: judged(99),
      version: other,
      by: 'benel',
      at: serverTimestamp(),
    })
    expect(oddsIn(await readAnalyses(code))).toEqual({})
    await expect(saveAnalysis(code, 1, judged(60), 'viv')).resolves.toEqual(judged(60))
    expect(oddsIn(await readAnalyses(code))).toEqual({ 1: 60 })
  }, 30_000)
})

describe('a finished game read back', () => {
  it('takes an analysis in its cache once it is kept, and not when it is refused', async () => {
    const code = await finishedGame()
    await saveAnalysis(code, 1, judged(60), 'viv')
    const read = await readGameBack(code)
    expect(oddsIn(read.analyses)).toEqual({ 1: 60 })

    // An empty name is refused by the rules.
    await expect(keepAnalysis(code, 2, judged(50), '')).rejects.toMatchObject(REFUSED)
    expect(oddsIn(read.analyses)).toEqual({ 1: 60 })

    await expect(keepAnalysis(code, 2, judged(50), 'stats')).resolves.toEqual(judged(50))
    expect(oddsIn(read.analyses)).toEqual({ 1: 60, 2: 50 })
  }, 30_000)

  it('found in the database, another device having kept it first, it is the one taken', async () => {
    const code = await finishedGame()
    const read = await readGameBack(code)
    await saveAnalysis(code, 1, judged(60), 'viv')
    await expect(keepAnalysis(code, 1, judged(20), 'stats')).resolves.toEqual(judged(60))
    expect(oddsIn(read.analyses)).toEqual({ 1: 60 })
  }, 30_000)
})

describe('the summary of a game', () => {
  const summaryOf = (odds: number) => summarizeGame([1], new Map([[1, judged(odds)]]))!
  const found = async (code: string) => (await readAnalysisSummaries()).find((s) => s.code === code)

  it('is kept once, with the figures of each deal', async () => {
    const code = await finishedGame()
    const mine = { code, ...summaryOf(60) }
    await expect(saveAnalysisSummary(mine)).resolves.toMatchObject(mine)
    expect(await found(code)).toMatchObject({ ...mine, version: ANALYSIS_VERSION })
    // A second one, from other figures: the first stands, and is the one handed back.
    const second = await saveAnalysisSummary({ code, ...summaryOf(20) })
    expect(second.byDeal).toEqual(mine.byDeal)
  }, 30_000)

  it('refused for another reason, says so', async () => {
    const code = await newGame()
    await expect(saveAnalysisSummary({ code, ...summaryOf(60) })).rejects.toMatchObject(REFUSED)
    expect(await found(code)).toBeUndefined()
  }, 30_000)

  it('kept without the figures of each deal, stays readable', async () => {
    const code = await finishedGame()
    const { players, deals } = summaryOf(60)
    const id = `${code}-v${ANALYSIS_VERSION}`
    await setDoc(doc(mainClient.db, 'analysisSummaries', id), {
      code,
      version: ANALYSIS_VERSION,
      players,
      deals,
      at: serverTimestamp(),
    })
    const read = await found(code)
    expect(read).toMatchObject({ code, players, deals })
    expect(read).not.toHaveProperty('byDeal')
  }, 30_000)
})
