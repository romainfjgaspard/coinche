// @vitest-environment happy-dom
/** The analysis of one deal: what the screen says, and offers, when it could not be kept. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, shallowRef } from 'vue'
import type { JudgedCard } from '../../game/cardAnalysis'
import type { ReviewedDeal } from '../../game/review'

const judged = [
  { player: 'viv', card: 'As', trick: 1, quality: 'best', oddsLoss: 0, contractOdds: 50, options: [] },
] as unknown as JudgedCard[]
const launch = vi.fn<() => Promise<JudgedCard[]>>()
vi.mock('../../composables/useCardAnalysis', async () => {
  const vue = await import('vue')
  return {
    useCardAnalysis: () => {
      const mine = vue.shallowRef<JudgedCard[] | null>(null)
      return {
        judged: mine,
        pendingAction: vue.ref(false),
        done: vue.ref(0),
        total: vue.ref(0),
        error: vue.ref(null),
        launch: async () => (mine.value = await launch()),
      }
    },
  }
})
vi.mock('../../composables/useAnalysisSummaries', () => ({ notKeptText: () => 'Pas gardée.' }))
vi.mock('../../stores/roster', () => ({ nameOf: (p: string) => p }))
const { default: CardAnalysis } = await import('../CardAnalysis.vue')
const { provideGameView } = await import('../../composables/useGameView')
type View = Parameters<typeof provideGameView>[0]

const store = vi.fn<(n: number, judged: JudgedCard[]) => Promise<void>>()
const deal = { number: 4, tricks: [{ number: 1 }] } as unknown as ReviewedDeal

function open() {
  const byDeal = shallowRef(new Map<number, JudgedCard[]>())
  const view = {
    seating: ref(['romain', 'benel', 'viv', 'roux']),
    players: ref(['viv', 'romain', 'roux', 'benel']),
    us: ref(0),
    analyses: { byDeal, canAnalyze: ref(true), store },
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
  launch.mockReset().mockResolvedValue(judged)
  store.mockReset().mockResolvedValue()
})

describe('an analysis that could not be kept', () => {
  it('shows all the same, and is kept on a second try without being computed again', async () => {
    store.mockRejectedValueOnce(new Error('no answer'))
    const w = open()
    await w.get('button').trigger('click')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toContain('Pas gardée.')
    expect(w.text()).toContain('Joueur')

    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(store.mock.calls).toEqual([
      [4, judged],
      [4, judged],
    ])
    expect(launch).toHaveBeenCalledTimes(1)
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })

  it('says nothing when it is kept', async () => {
    const w = open()
    await w.get('button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })
})
