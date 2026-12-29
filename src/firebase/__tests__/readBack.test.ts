import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameEvent } from '../../game/events'

const readJournal = vi.fn<() => Promise<GameEvent[]>>()
const getDoc = vi.fn<() => Promise<{ data: () => unknown }>>()
const getDocs = vi.fn<() => Promise<{ docs: { id: string; data: () => unknown }[] }>>()
const saveAnalysis = vi.fn(async () => {})
vi.mock('../app', () => ({ mainClient: { app: { name: 'main' } } }))
vi.mock('../meter', () => ({ getDoc: () => getDoc(), getDocs: () => getDocs() }))
vi.mock('../game', () => ({
  gameRef: () => ({}),
  readJournal: () => readJournal(),
  signIn: async () => 'u-reader',
}))
vi.mock('../analyses', () => ({
  ANALYSIS_VERSION: 1,
  analysesRef: () => ({}),
  saveAnalysis: (...a: unknown[]) => saveAnalysis(...(a as [])),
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
  getDocs.mockReset().mockResolvedValue({
    docs: [
      { id: '2', data: () => ({ judged: [], version: 1 }) },
      { id: '3', data: () => ({ judged: [], version: 0 }) },
    ],
  })
  saveAnalysis.mockClear()
})

describe('a finished game read back', () => {
  it('brings its journal, its game and the analyses of the current method', async () => {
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
    expect(getDocs).toHaveBeenCalledTimes(1)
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
    getDocs.mockRejectedValue(new Error('quota'))
    await expect(readGameBack(fresh())).rejects.toMatchObject({ kind: 'failed' })
  })

  it('adds an analysis kept since to what the session has read', async () => {
    const code = fresh()
    await readGameBack(code)
    await keepAnalysis(code, 5, [], 'romain')
    expect(saveAnalysis).toHaveBeenCalledWith(code, 5, [], 'romain', { app: { name: 'main' } })
    expect((await readGameBack(code)).analyses.has(5)).toBe(true)
  })
})
