/** The deals asked for one by one: they run in turn, whatever the screen shows, and are kept in their own game. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { JudgedCard } from '../../game/cardAnalysis'
import type { Seating } from '../../game/players'
import type { ReviewedDeal } from '../../game/review'
import type { AnalysisKeeper } from '../useGameView'

const cards = (deal: number): JudgedCard[] => [{ player: 'viv', trick: deal }] as unknown as JudgedCard[]
/** The runs started, in order; each one waits for the test to end it. */
const runs: {
  deal: number
  progress: (done: number, total: number) => void
  end: (judged: JudgedCard[] | null) => Promise<void>
  cancelled: boolean
}[] = []
const flush = () => new Promise<void>((r) => setTimeout(r))
vi.mock('../analysisWorkers', () => ({
  analyzeInWorkers: (d: { number: number }, _s: unknown, progress: (d: number, t: number) => void) => {
    let settle: (judged: JudgedCard[] | null) => void = () => {}
    const result = new Promise<JudgedCard[] | null>((r) => (settle = r))
    const run = {
      deal: d.number,
      progress,
      end: async (judged: JudgedCard[] | null) => {
        settle(judged)
        await flush()
      },
      cancelled: false,
    }
    runs.push(run)
    return {
      result,
      cancel: () => {
        run.cancelled = true
        settle(null)
      },
    }
  },
}))

const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const deals = (...numbers: number[]) => numbers.map((number) => ({ number }) as unknown as ReviewedDeal)
function keeperOf(code: string) {
  const kept = new Map<number, JudgedCard[]>()
  const keep = vi.fn<AnalysisKeeper['keep']>(async (n, judged) => void kept.set(n, judged))
  return { code, kept, keep, has: (n: number) => kept.has(n) }
}
const fresh = async () => {
  vi.resetModules()
  return (await import('../useDealAnalysis')).useDealAnalysis()
}

beforeEach(() => {
  runs.length = 0
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('the analyses asked for from a screen', () => {
  it('run one after the other, and say where each one is', async () => {
    const { ask, taskOf, roundOf } = await fresh()
    const game = keeperOf('AAAA')
    ask(game, SEATING, deals(1))
    ask(game, SEATING, deals(2))
    expect(runs.map((r) => r.deal)).toEqual([1])
    runs[0].progress(8, 32)
    expect(taskOf('AAAA', 1)).toMatchObject({ state: 'computing', done: 8, total: 32 })
    expect(taskOf('AAAA', 2)).toMatchObject({ state: 'waiting' })
    expect(roundOf('AAAA')).toEqual({ asked: 2, over: 0 })

    await runs[0].end(cards(1))
    expect(game.kept.get(1)).toEqual(cards(1))
    expect(taskOf('AAAA', 1)).toMatchObject({ state: 'kept', judged: cards(1) })
    expect(runs.map((r) => r.deal)).toEqual([1, 2])
    expect(roundOf('AAAA')).toEqual({ asked: 2, over: 1 })

    await runs[1].end(cards(2))
    expect(roundOf('AAAA')).toBeNull()
  })

  it('go to the game each was asked for, and never mix deals of the same number', async () => {
    const { ask, taskOf } = await fresh()
    const [a, b] = [keeperOf('AAAA'), keeperOf('BBBB')]
    ask(a, SEATING, deals(4))
    ask(b, SEATING, deals(4))
    await runs[0].end(cards(1))
    expect(taskOf('BBBB', 4)).toMatchObject({ state: 'computing' })
    await runs[1].end(cards(2))
    expect([a.kept.get(4), b.kept.get(4)]).toEqual([cards(1), cards(2)])
  })

  it('are asked for once, and skip a deal that another player analysed meanwhile', async () => {
    const { ask, taskOf } = await fresh()
    const game = keeperOf('AAAA')
    ask(game, SEATING, deals(1, 2, 3))
    ask(game, SEATING, deals(1, 2))
    game.kept.set(2, cards(9))
    await runs[0].end(cards(1))
    expect(runs.map((r) => r.deal)).toEqual([1, 3])
    expect(taskOf('AAAA', 2)).toBeNull()
  })

  it('stop for one deal or for the whole game, without a failure, and can be asked for again', async () => {
    const { ask, stop, taskOf, roundOf } = await fresh()
    const [a, b] = [keeperOf('AAAA'), keeperOf('BBBB')]
    ask(a, SEATING, deals(1, 2, 3))
    ask(b, SEATING, deals(1))
    stop('AAAA', 2)
    expect(runs[0].cancelled).toBe(false)
    expect(taskOf('AAAA', 2)).toBeNull()

    stop('AAAA')
    // Asked for again before the stopped run has even answered.
    ask(a, SEATING, deals(1))
    await flush()
    expect(runs[0].cancelled).toBe(true)
    expect(runs.map((r) => r.deal)).toEqual([1, 1])
    await runs[1].end(cards(1))
    await runs[2].end(cards(1))
    expect([...a.kept.keys(), ...b.kept.keys()]).toEqual([1, 1])
    expect(roundOf('AAAA')).toBeNull()
  })

  it('go on after a deal that could not be computed, which can be asked for again', async () => {
    const { ask, taskOf, tasksOf } = await fresh()
    const game = keeperOf('AAAA')
    ask(game, SEATING, deals(1, 2))
    await runs[0].end(null)
    expect(taskOf('AAAA', 1)).toMatchObject({ state: 'notComputed', judged: null })
    await runs[1].end(cards(2))
    ask(game, SEATING, deals(1))
    await runs[2].end(cards(1))
    expect(tasksOf('AAAA').map((t) => [t.deal, t.state])).toEqual([
      [1, 'kept'],
      [2, 'kept'],
    ])
  })

  it('stop at a deal that could not be kept, then only keep it again', async () => {
    const { ask, taskOf } = await fresh()
    const [a, b] = [keeperOf('AAAA'), keeperOf('BBBB')]
    const refused = new Error('no answer')
    a.keep.mockRejectedValueOnce(refused)
    ask(a, SEATING, deals(1, 2))
    ask(b, SEATING, deals(1))
    await runs[0].end(cards(1))
    expect(taskOf('AAAA', 1)).toMatchObject({ state: 'notKept', judged: cards(1), error: refused })
    expect(taskOf('AAAA', 2)).toBeNull()
    // The other game is not concerned.
    await runs[1].end(cards(1))
    expect(b.kept.has(1)).toBe(true)

    ask(a, SEATING, deals(1))
    // The reason stays on screen until the new answer.
    expect(taskOf('AAAA', 1)).toMatchObject({ state: 'keeping', error: refused })
    await flush()
    expect(taskOf('AAAA', 1)).toMatchObject({ state: 'kept', error: null })
    expect(runs).toHaveLength(2)
  })
})
