import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisSummary } from '../../firebase/analyses'
import type { JudgedCard } from '../../game/cardAnalysis'

const readAnalysisSummaries = vi.fn<() => Promise<AnalysisSummary[]>>()
const saveAnalysisSummary = vi.fn<(s: Omit<AnalysisSummary, 'version'>) => Promise<AnalysisSummary>>()
vi.mock('../../firebase/analyses', () => ({
  readAnalysisSummaries: () => readAnalysisSummaries(),
  saveAnalysisSummary: (s: Omit<AnalysisSummary, 'version'>) => saveAnalysisSummary(s),
}))

/** The summaries live for the whole session: each test takes a session of its own. */
const fresh = async () => {
  vi.resetModules()
  return import('../useAnalysisSummaries')
}
const card = (player: string): JudgedCard =>
  ({ player, quality: 'best', oddsLoss: 0, options: [] }) as unknown as JudgedCard
const DEALS = [{ number: 1 }, { number: 2 }]
const BOTH = new Map([
  [1, [card('viv')]],
  [2, [card('roux')]],
])

beforeEach(() => {
  readAnalysisSummaries.mockReset().mockResolvedValue([])
  saveAnalysisSummary.mockReset().mockImplementation(async (s) => ({ ...s, version: 1 }))
})

describe('the summary of a game whose deals are all analysed', () => {
  it('is kept, and enters the table at once', async () => {
    const { summaries, loadSummaries, keepSummary } = await fresh()
    await loadSummaries()
    await expect(keepSummary('KDVA', DEALS, BOTH)).resolves.toBe(true)
    expect(saveAnalysisSummary).toHaveBeenCalledTimes(1)
    expect(summaries.value?.get('KDVA')).toMatchObject({ deals: 2, players: { viv: { best: 1 } } })
  })

  it('waits for the last deal', async () => {
    const { keepSummary } = await fresh()
    await expect(keepSummary('KDVA', DEALS, new Map([[1, [card('viv')]]]))).resolves.toBe(false)
    expect(saveAnalysisSummary).not.toHaveBeenCalled()
  })

  it('is written once', async () => {
    const { loadSummaries, keepSummary } = await fresh()
    await loadSummaries()
    await keepSummary('KDVA', DEALS, BOTH)
    await expect(keepSummary('KDVA', DEALS, BOTH)).resolves.toBe(true)
    expect(saveAnalysisSummary).toHaveBeenCalledTimes(1)
  })

  it('is the one already in the database when another device wrote it first', async () => {
    const theirs: AnalysisSummary = { code: 'KDVA', version: 1, players: {}, deals: 7 }
    saveAnalysisSummary.mockResolvedValue(theirs)
    const { summaries, loadSummaries, keepSummary } = await fresh()
    await loadSummaries()
    await keepSummary('KDVA', DEALS, BOTH)
    expect(summaries.value?.get('KDVA')).toEqual(theirs)
  })

  it('is not lost when the summaries were still being read', async () => {
    let answer: (list: AnalysisSummary[]) => void = () => {}
    readAnalysisSummaries.mockReturnValue(new Promise((r) => (answer = r)))
    const { summaries, loadSummaries, keepSummary } = await fresh()
    const loading = loadSummaries()
    const keeping = keepSummary('KDVA', DEALS, BOTH)
    // Read before the write: the list does not hold it.
    answer([])
    await Promise.all([loading, keeping])
    expect(summaries.value?.has('KDVA')).toBe(true)
  })

  it('refused, stays out of the table, and the screen has something to say', async () => {
    saveAnalysisSummary.mockRejectedValue(new Error('permission-denied'))
    const { summaries, loadSummaries, keepSummary, notKeptText, SummaryNotKept } = await fresh()
    await loadSummaries()
    const refusal = await keepSummary('KDVA', DEALS, BOTH).catch((e) => e)
    expect(refusal).toBeInstanceOf(SummaryNotKept)
    expect(summaries.value?.has('KDVA')).toBe(false)
    expect(notKeptText(refusal)).toContain('pas le bilan de la partie')
    expect(notKeptText(new Error('permission-denied'))).toContain('n’a pas pu être gardée')
  })
})
