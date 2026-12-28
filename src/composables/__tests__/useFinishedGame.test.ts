import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import type { GameReadBack } from '../../firebase/readBack'
import type { Seating } from '../../game/players'

const readGameBack = vi.fn<(code: string) => Promise<GameReadBack>>()
const keepAnalysis = vi.fn(async () => {})
vi.mock('../../firebase/readBack', async (original) => ({
  ...(await original<typeof import('../../firebase/readBack')>()),
  readGameBack: (code: string) => readGameBack(code),
  keepAnalysis: (...a: unknown[]) => keepAnalysis(...(a as [])),
}))
const session = { playerId: null as string | null }
vi.mock('../../stores/session', () => ({ useSession: () => session }))

const { ReadBackError } = await import('../../firebase/readBack')
const { useFinishedGame } = await import('../useFinishedGame')

const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const played = (uid: string, analyses = new Map<number, []>()): GameReadBack => ({
  events: [],
  game: {
    seating: SEATING,
    seats: Object.fromEntries(SEATING.map((p) => [p, { uid: `u-${p}` }])),
    scores: [1010, 640],
  },
  analyses,
  uid,
})

beforeEach(() => {
  readGameBack.mockReset()
  keepAnalysis.mockClear()
  session.playerId = null
})

describe('a finished game opened from the statistics', () => {
  it('is read, then seen from the first duo by a device that did not play it', async () => {
    readGameBack.mockResolvedValue(played('u-stranger', new Map([[3, []]])))
    const { status, view } = useFinishedGame(() => 'KDVA')
    expect(status.value).toBe('reading')
    await flushPromises()
    expect(readGameBack).toHaveBeenCalledWith('KDVA')
    expect(status.value).toBe('ready')
    expect(view.us.value).toBe(0)
    expect(view.scores.value).toEqual([1010, 640])
    // The analyses already kept show; this device may add the missing ones, under a neutral name.
    expect(view.analyses.byDeal.value.has(3)).toBe(true)
    expect(view.analyses.canAnalyze.value).toBe(true)
    await view.analyses.store(4, [])
    expect(keepAnalysis).toHaveBeenCalledWith('KDVA', 4, [], 'stats')
  })

  it('is seen from the team of the device that played it, which may keep an analysis', async () => {
    readGameBack.mockResolvedValue(played('u-benel'))
    const { view } = useFinishedGame(() => 'KDVA')
    await flushPromises()
    expect(view.me.value).toBe('benel')
    expect(view.us.value).toBe(1)
    expect(view.analyses.canAnalyze.value).toBe(true)
    await view.analyses.store(4, [])
    expect(keepAnalysis).toHaveBeenCalledWith('KDVA', 4, [], 'benel')
    expect(view.analyses.byDeal.value.has(4)).toBe(true)
  })

  it('is seen from the team of the player chosen on another device, who analyses it under their name', async () => {
    session.playerId = 'roux'
    readGameBack.mockResolvedValue(played('u-phone-2'))
    const { view } = useFinishedGame(() => 'KDVA')
    await flushPromises()
    expect(view.me.value).toBe('roux')
    expect(view.us.value).toBe(1)
    expect(view.analyses.canAnalyze.value).toBe(true)
    await view.analyses.store(4, [])
    expect(keepAnalysis).toHaveBeenCalledWith('KDVA', 4, [], 'roux')
  })

  it('says when the reading is refused, the game unfinished, or the reading failed', async () => {
    for (const kind of ['refused', 'unfinished', 'failed'] as const) {
      readGameBack.mockRejectedValueOnce(new ReadBackError(kind))
      const { status } = useFinishedGame(() => 'KDVA')
      await flushPromises()
      expect(status.value).toBe(kind)
    }
  })

  it('reads again on demand after a failure, and follows the game asked for', async () => {
    readGameBack.mockRejectedValueOnce(new Error('network')).mockResolvedValue(played('u-stranger'))
    const code = ref('KDVA')
    const { status, retry } = useFinishedGame(() => code.value)
    await flushPromises()
    expect(status.value).toBe('failed')
    await retry()
    expect(status.value).toBe('ready')
    code.value = 'MSEV'
    await flushPromises()
    expect(readGameBack).toHaveBeenLastCalledWith('MSEV')
  })
})
