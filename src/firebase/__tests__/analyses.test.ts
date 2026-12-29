/** What becomes of a write that is refused, or that gets no answer. The rest is tested on the emulator. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ANALYSIS_VERSION } from '../../game/analysisMethod'
import type { JudgedCard } from '../../game/cardAnalysis'

const setDoc = vi.fn<(ref: string, data: object) => Promise<void>>()
/** What the server holds, by path; `pending` is only written on this device. */
const server = new Map<string, { data: object; pending?: boolean }>()
const reads: string[] = []
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...path: string[]) => path.join('/'),
  doc: (parent: string, id: string) => `${parent}/${id}`,
  query: (c: string) => c,
  where: () => null,
  serverTimestamp: () => null,
  setDoc: (ref: string, data: object) => setDoc(ref, data),
}))
vi.mock('../app', () => ({ mainClient: { db: null } }))
vi.mock('../meter', () => ({
  getDoc: async (ref: string) => {
    reads.push(ref)
    const found = server.get(ref)
    return {
      id: ref.split('/').at(-1),
      exists: () => found !== undefined,
      data: () => found?.data,
      metadata: { hasPendingWrites: found?.pending ?? false },
    }
  },
}))

const { saveAnalysis, saveAnalysisSummary } = await import('../analyses')

const mine = [{ card: 'As' } as JudgedCard]
const theirs = [{ card: '7h' } as JudgedCard]
const refusal = Object.assign(new Error('refused'), { code: 'permission-denied' })
const idOf = (n: number) => `games/KDVA/analyses/${n}-v${ANALYSIS_VERSION}`
const summaryId = `analysisSummaries/KDVA-v${ANALYSIS_VERSION}`

beforeEach(() => {
  vi.useFakeTimers()
  setDoc.mockReset().mockResolvedValue()
  server.clear()
  reads.length = 0
})
afterEach(() => vi.useRealTimers())

describe('an analysis or a summary written once', () => {
  it('reads nothing when the write goes through', async () => {
    await expect(saveAnalysis('KDVA', 3, mine, 'viv')).resolves.toEqual(mine)
    expect(setDoc.mock.calls[0][0]).toBe(idOf(3))
    expect(reads).toEqual([])
  })

  it('refused, is the one already kept when there is one', async () => {
    setDoc.mockRejectedValue(refusal)
    server.set(idOf(3), { data: { judged: theirs, version: ANALYSIS_VERSION } })
    await expect(saveAnalysis('KDVA', 3, mine, 'viv')).resolves.toEqual(theirs)
    const summary = { code: 'KDVA', version: ANALYSIS_VERSION, players: {}, deals: 9 }
    server.set(summaryId, { data: summary })
    await expect(saveAnalysisSummary({ code: 'KDVA', players: {}, deals: 1 })).resolves.toEqual(summary)
  })

  it('refused with nothing kept, lets the refusal through', async () => {
    setDoc.mockRejectedValue(refusal)
    await expect(saveAnalysis('KDVA', 3, mine, 'viv')).rejects.toBe(refusal)
    await expect(saveAnalysisSummary({ code: 'KDVA', players: {}, deals: 1 })).rejects.toBe(refusal)
  })

  it('does not take for kept what only this device has written', async () => {
    setDoc.mockRejectedValue(refusal)
    server.set(idOf(3), { data: { judged: theirs, version: ANALYSIS_VERSION }, pending: true })
    await expect(saveAnalysis('KDVA', 3, mine, 'viv')).rejects.toBe(refusal)
  })

  it('without an answer, gives up after half a minute instead of waiting in silence', async () => {
    setDoc.mockReturnValue(new Promise(() => {}))
    const outcome = saveAnalysis('KDVA', 3, mine, 'viv').then(
      () => 'kept',
      (e: Error) => e.message,
    )
    await vi.advanceTimersByTimeAsync(29_000)
    await expect(Promise.race([outcome, 'waiting'])).resolves.toBe('waiting')
    await vi.advanceTimersByTimeAsync(1_000)
    await expect(outcome).resolves.toContain('no answer')
    // The local copy of an unsent write would look kept: it is not read.
    expect(reads).toEqual([])
  })
})
