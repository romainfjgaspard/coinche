import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { JudgedCard } from '../../game/cardAnalysis'

const card = (player: string): JudgedCard =>
  ({ player, quality: 'best', oddsLoss: 0, options: [] }) as unknown as JudgedCard

/** Two deals per game; the analyses each game starts with. */
const games = new Map<string, Map<number, JudgedCard[]>>()
const refuse = new Set<string>()
const computed: string[] = []

vi.mock('../../firebase/analyses', () => ({
  readAnalysisSummaries: async () => [],
  saveAnalysisSummary: async (s: object) => ({ ...s, version: 1 }),
}))
vi.mock('../../firebase/readBack', () => ({
  readGameBack: async (code: string) => ({
    events: code,
    game: { seating: [] },
    analyses: games.get(code),
  }),
  keepAnalysis: async (code: string, n: number, judged: JudgedCard[]) => {
    if (refuse.has(code)) throw new Error('permission-denied')
    games.get(code)!.set(n, judged)
    return judged
  },
}))
vi.mock('../../game/review', () => ({ analyzableDeals: () => [{ number: 1 }, { number: 2 }] }))
vi.mock('../useCardAnalysis', () => ({
  analyzeInWorkers: (d: { number: number }) => {
    computed.push(String(d.number))
    return { result: Promise.resolve([card('viv')]), cancel: () => {} }
  },
}))

const bulk = async () => {
  vi.resetModules()
  return (await import('../useBulkAnalysis')).useBulkAnalysis()
}

beforeEach(() => {
  games.clear()
  refuse.clear()
  computed.length = 0
  for (const code of ['AAAA', 'BBBB', 'CCCC']) games.set(code, new Map())
})

describe('the analysis of many games', () => {
  it('goes through the games it is given, and no other', async () => {
    const { run, summaries, lastRun } = await bulk()
    await run(['AAAA', 'CCCC'], 'viv')
    expect([...summaries.value!.keys()]).toEqual(['AAAA', 'CCCC'])
    expect(lastRun.value).toEqual({ analysed: 2, stopped: false })
    expect(games.get('BBBB')!.size).toBe(0)
  })

  it('sums up a game whose analyses are all kept without computing anything', async () => {
    games.set('AAAA', new Map([1, 2].map((n) => [n, [card('roux')]])))
    const { run, summaries } = await bulk()
    await run(['AAAA'], 'viv')
    expect(computed).toEqual([])
    expect(summaries.value!.get('AAAA')).toMatchObject({ deals: 2, players: { roux: { best: 2 } } })
  })

  it('does not sum up a game when an analysis could not be kept: it names it, and goes on', async () => {
    refuse.add('AAAA')
    const { run, summaries, failed, lastRun } = await bulk()
    await run(['AAAA', 'BBBB'], 'viv')
    expect(failed.value).toEqual(['AAAA'])
    expect([...summaries.value!.keys()]).toEqual(['BBBB'])
    expect(lastRun.value).toEqual({ analysed: 1, stopped: false })
    // The first refusal ends that game: its second deal is not computed for nothing.
    expect(computed).toEqual(['1', '1', '2'])
  })
})
