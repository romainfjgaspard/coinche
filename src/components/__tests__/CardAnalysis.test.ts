// @vitest-environment happy-dom
/** The analysis of one deal: it outlives its screen, and the screen says what could not be kept. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref, shallowRef } from 'vue'
import type { JudgedCard } from '../../game/cardAnalysis'
import type { ReviewedDeal } from '../../game/review'

const judged = [
  { player: 'viv', card: 'As', trick: 1, quality: 'best', oddsLoss: 0, contractOdds: 50, options: [] },
] as unknown as JudgedCard[]
let end: (judged: JudgedCard[] | null) => void = () => {}
const cancel = vi.fn<() => void>(() => end(null))
const analyzeInWorkers = vi.fn<(...a: unknown[]) => object>((_deal, _seating, progress) => {
  ;(progress as (done: number, total: number) => void)(8, 32)
  return { result: new Promise((r) => (end = r)), cancel }
})
vi.mock('../../composables/analysisWorkers', () => ({
  analyzeInWorkers: (...a: unknown[]) => analyzeInWorkers(...a),
}))
vi.mock('../../composables/useAnalysisSummaries', () => ({ notKeptText: () => 'Pas gardée.' }))
vi.mock('../../stores/roster', () => ({ nameOf: (p: string) => p }))
const { default: CardAnalysis } = await import('../CardAnalysis.vue')
const { provideGameView } = await import('../../composables/useGameView')
type View = Parameters<typeof provideGameView>[0]

const keep = vi.fn<(n: number, judged: JudgedCard[]) => Promise<void>>()
const deal = { number: 4, tricks: [{ number: 1 }] } as unknown as ReviewedDeal
/** Another game for each test: the analyses asked for are shared by the whole app. */
let games = 0

function open() {
  const keeper = { code: `GAME${games}`, has: () => false, keep }
  const view = {
    seating: ref(['romain', 'benel', 'viv', 'roux']),
    players: ref(['viv', 'romain', 'roux', 'benel']),
    us: ref(0),
    analyses: { byDeal: shallowRef(new Map<number, JudgedCard[]>()), keeper: computed(() => keeper) },
  } as unknown as View
  return mount(
    defineComponent({
      setup() {
        provideGameView(view)
        return () => h(CardAnalysis, { deal })
      },
    }),
    { global: { stubs: { CardText: true } } },
  )
}

beforeEach(() => {
  games += 1
  analyzeInWorkers.mockClear()
  cancel.mockClear()
  keep.mockReset().mockResolvedValue()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('an analysis whose screen is left', () => {
  it('goes on, and shows where it is on return', async () => {
    const w = open()
    await w.get('button').trigger('click')
    w.unmount()
    expect(cancel).not.toHaveBeenCalled()
    expect(open().get('[role="status"]').text()).toContain('8 / 32 cartes')
    end(judged)
    await flushPromises()
    expect(keep).toHaveBeenCalledWith(4, judged)
    const back = open()
    expect(back.text()).toContain('Analyse gardée')
    expect(analyzeInWorkers).toHaveBeenCalledTimes(1)
  })

  it('stops when asked to, and can be run again', async () => {
    const w = open()
    await w.get('button').trigger('click')
    await w.get('[role="status"] button').trigger('click')
    await flushPromises()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.get('button').text()).toContain('Analyser chaque carte')
    expect(keep).not.toHaveBeenCalled()
  })
})

describe('an analysis that could not be kept', () => {
  it('shows all the same, and is kept on a second try without being computed again', async () => {
    keep.mockRejectedValueOnce(new Error('no answer'))
    const w = open()
    await w.get('button').trigger('click')
    end(judged)
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toContain('Pas gardée.')
    expect(w.text()).toContain('Joueur')

    await w.get('[role="alert"] button').trigger('click')
    // The message holds its place until the answer.
    expect(keep).toHaveBeenCalledTimes(2)
    await flushPromises()
    expect(keep.mock.calls).toEqual([
      [4, judged],
      [4, judged],
    ])
    expect(analyzeInWorkers).toHaveBeenCalledTimes(1)
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })

  it('says nothing when it is kept', async () => {
    const w = open()
    await w.get('button').trigger('click')
    end(judged)
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })
})
