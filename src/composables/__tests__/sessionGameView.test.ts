/** The game at its table: when keeping an analysis also brings the summary of the game. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import type { JudgedCard } from '../../game/cardAnalysis'

const keepSummary = vi.fn<(...a: unknown[]) => Promise<boolean>>()
vi.mock('../useAnalysisSummaries', () => ({ keepSummary: (...a: unknown[]) => keepSummary(...a) }))
const DEALS = [{ number: 1 }]
vi.mock('../../game/review', () => ({ analyzableDeals: () => DEALS }))

const session = reactive({
  code: 'KDVA' as string | null,
  playerId: 'viv',
  game: { phase: 'playing' },
  events: [],
  seating: ['romain', 'benel', 'viv', 'roux'],
  myTeam: 0,
  analyses: new Map<number, JudgedCard[]>(),
  storeAnalysis: vi.fn<(n: number, judged: JudgedCard[]) => Promise<void>>(),
})
vi.mock('../../stores/session', () => ({ useSession: () => session }))

const { sessionGameView } = await import('../useGameView')
const store = (n: number) => sessionGameView().analyses.store(n, [])

beforeEach(() => {
  session.code = 'KDVA'
  session.game.phase = 'playing'
  session.analyses = new Map()
  session.storeAnalysis.mockReset().mockImplementation(async (n, judged) => {
    session.analyses = new Map(session.analyses).set(n, judged)
  })
  keepSummary.mockReset().mockResolvedValue(true)
})

describe('an analysis kept from the table', () => {
  it('brings no summary while the game goes on', async () => {
    await store(1)
    expect(session.storeAnalysis).toHaveBeenCalledWith(1, [])
    expect(keepSummary).not.toHaveBeenCalled()
  })

  it('brings the summary once the game is finished', async () => {
    session.game.phase = 'finished'
    await store(1)
    expect(keepSummary).toHaveBeenCalledTimes(1)
    expect(keepSummary).toHaveBeenCalledWith('KDVA', DEALS, new Map([[1, []]]))
  })

  it('leaves the summary alone when the analysis could not be kept, or the table has moved on', async () => {
    session.game.phase = 'finished'
    session.storeAnalysis.mockRejectedValueOnce(new Error('refused'))
    await expect(store(1)).rejects.toThrow('refused')
    session.storeAnalysis.mockImplementationOnce(async () => {
      session.code = 'NEXT'
    })
    await store(1)
    expect(keepSummary).not.toHaveBeenCalled()
  })
})
