import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { JudgedCard } from '../../game/cardAnalysis'
import type { GameEvent } from '../../game/events'

const readJournal = vi.fn<() => Promise<GameEvent[]>>()
const getDoc = vi.fn<() => Promise<{ data: () => unknown }>>()
const readAnalyses = vi.fn<() => Promise<Map<number, JudgedCard[]>>>()
const saveAnalysis = vi.fn<(...a: unknown[]) => Promise<JudgedCard[]>>()
vi.mock('../app', () => ({ mainClient: { app: { name: 'main' } } }))
vi.mock('../meter', () => ({ getDoc: () => getDoc() }))
vi.mock('../game', () => ({
  gameRef: () => ({}),
  readJournal: () => readJournal(),
  signIn: async () => 'u-reader',
}))
vi.mock('../analyses', () => ({
  readAnalyses: () => readAnalyses(),
  saveAnalysis: (...a: unknown[]) => saveAnalysis(...a),
}))

const { ReadBackError, keepAnalysis, readGameBack } = await import('../readBack')

const ev = (type: string, seq: number, extra: Record<string, unknown> = {}): GameEvent =>
  ({ type, seq, at: 0, ...extra }) as GameEvent
const GAME = {
  seating: ['romain', 'benel', 'viv', 'roux'],
  seats: { romain: { uid: 'u-romain' } },
  phase: 'finished',
  scores: [1010, 640],
  target: 1000,
}
let codes = 0
/** A code of its own for each test: what is read is kept for the whole session. */
const fresh = (): string => `G${String(++codes).padStart(3, 'A')}`

beforeEach(() => {
  readJournal.mockReset().mockResolvedValue([ev('deal_started', 1), ev('bid', 2)])
  getDoc.mockReset().mockResolvedValue({ data: () => GAME })
  readAnalyses.mockReset().mockResolvedValue(new Map([[2, []]]))
  saveAnalysis.mockReset().mockResolvedValue([])
})

describe('a finished game read back', () => {
  it('brings its journal, its game and the analyses kept', async () => {
    const r = await readGameBack(fresh())
    expect(r.events.map((e) => e.type)).toEqual(['deal_started', 'bid'])
    expect(r.game).toMatchObject({ seating: GAME.seating, target: 1000 })
    // The scores of the view come from the journal: those of the document are not passed on.
    expect(r.game).not.toHaveProperty('scores')
    expect([...r.analyses.keys()]).toEqual([2])
    expect(r.uid).toBe('u-reader')
  })

  it('leaves out the bids taken back on a vote', async () => {
    readJournal.mockResolvedValue([
      ev('deal_started', 1),
      ev('bid', 2, { player: 'viv' }),
      ev('bid_undone', 3, { of: 'viv', by: 'roux', bidSeq: 2 }),
    ])
    const r = await readGameBack(fresh())
    expect(r.events.map((e) => e.type)).toEqual(['deal_started', 'bid_undone'])
  })

  it('is read once for the whole session', async () => {
    const code = fresh()
    await readGameBack(code)
    await readGameBack(code)
    expect(readJournal).toHaveBeenCalledTimes(1)
    expect(readAnalyses).toHaveBeenCalledTimes(1)
  })

  it('says a refusal of the rules, and reads again next time', async () => {
    const code = fresh()
    readJournal.mockRejectedValueOnce(Object.assign(new Error('no'), { code: 'permission-denied' }))
    await expect(readGameBack(code)).rejects.toEqual(new ReadBackError('refused'))
    await expect(readGameBack(code)).resolves.toBeTruthy()
    expect(readJournal).toHaveBeenCalledTimes(2)
  })

  it('does not keep a game that is not finished: it is followed at its table', async () => {
    getDoc.mockResolvedValue({ data: () => ({ ...GAME, phase: 'playing' }) })
    const code = fresh()
    await expect(readGameBack(code)).rejects.toMatchObject({ kind: 'unfinished' })
    expect(readJournal).not.toHaveBeenCalled()
    getDoc.mockResolvedValue({ data: () => GAME })
    await expect(readGameBack(code)).resolves.toBeTruthy()
  })

  it('fails on anything else', async () => {
    getDoc.mockResolvedValue({ data: () => undefined })
    await expect(readGameBack(fresh())).rejects.toMatchObject({ kind: 'failed' })
    readAnalyses.mockRejectedValue(new Error('quota'))
    await expect(readGameBack(fresh())).rejects.toMatchObject({ kind: 'failed' })
  })

  it('adds an analysis kept since to what the session has read: the one that is kept', async () => {
    const code = fresh()
    await readGameBack(code)
    const theirs = [{ card: 'As' } as JudgedCard]
    saveAnalysis.mockResolvedValue(theirs)
    await expect(keepAnalysis(code, 5, [], 'romain')).resolves.toBe(theirs)
    expect(saveAnalysis).toHaveBeenCalledWith(code, 5, [], 'romain', { app: { name: 'main' } })
    expect((await readGameBack(code)).analyses.get(5)).toBe(theirs)
  })

  it('does not take an analysis that could not be kept', async () => {
    const code = fresh()
    await readGameBack(code)
    saveAnalysis.mockRejectedValue(new Error('refused'))
    await expect(keepAnalysis(code, 5, [], 'romain')).rejects.toThrow('refused')
    expect((await readGameBack(code)).analyses.has(5)).toBe(false)
  })
})
