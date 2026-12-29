// @vitest-environment happy-dom
/**
 * "Qualité du jeu" and what feeds it: the button analyses the games of the selection and says
 * how many, and a game whose deals are all analysed from its own view enters the table.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import type { Archive } from '../../game/archive'
import type { JudgedCard } from '../../game/cardAnalysis'

const DEALS = [{ number: 1 }, { number: 2 }, { number: 3 }]
const card = (player: string, quality: string): JudgedCard =>
  ({ player, quality, oddsLoss: 0, options: [], trick: 1 }) as unknown as JudgedCard

/** The database: the analyses of each game by deal, the summaries, and the writes it refuses. */
const db = {
  analyses: new Map<string, Map<number, JudgedCard[]>>(),
  summaries: new Map<string, object>(),
  refuses: null as 'analysis' | 'summary' | null,
}
const refusal = () => Object.assign(new Error('refused'), { code: 'permission-denied' })

vi.mock('../../firebase/analyses', () => ({
  readAnalysisSummaries: async () => [...db.summaries.values()],
  saveAnalysisSummary: async (s: { code: string }) => {
    if (db.refuses === 'summary') throw refusal()
    db.summaries.set(s.code, { ...s, version: 1 })
    return { ...s, version: 1 }
  },
}))
vi.mock('../../firebase/readBack', () => ({
  ReadBackError: class extends Error {},
  readGameBack: async (code: string) => ({
    events: [],
    game: { seating: ['romain', 'benel', 'viv', 'roux'], seats: {} },
    analyses: db.analyses.get(code) ?? db.analyses.set(code, new Map()).get(code),
    uid: 'u-reader',
  }),
  keepAnalysis: async (code: string, n: number, judged: JudgedCard[]) => {
    if (db.refuses === 'analysis') throw refusal()
    db.analyses.get(code)!.set(n, judged)
    return judged
  },
}))
vi.mock('../../game/review', async (original) => ({
  ...(await original<typeof import('../../game/review')>()),
  analyzableDeals: () => DEALS,
}))
const computed: number[] = []
/** What a computation waits for before it ends. */
let gate: Promise<void> = Promise.resolve()
vi.mock('../../composables/analysisWorkers', () => ({
  analyzeInWorkers: (d: { number: number }) => {
    computed.push(d.number)
    const result = gate.then(() => [card('viv', 'best'), card('roux', 'blunder')])
    return { result, cancel: () => {} }
  },
}))
vi.mock('../../stores/session', () => ({ useSession: () => ({ playerId: 'viv', archives: [] }) }))
vi.mock('../../stores/roster', () => ({ nameOf: (p: string) => p[0].toUpperCase() + p.slice(1) }))

const archivesOf = (...codes: string[]): Archive[] => codes.map((code) => ({ code }) as Archive)

/** The screens share what they know for the whole session: each test takes its own. */
async function open() {
  vi.resetModules()
  const { default: StatsQuality } = await import('../StatsQuality.vue')
  const { default: GameAnalysis } = await import('../GameAnalysis.vue')
  const { useFinishedGame } = await import('../../composables/useFinishedGame')
  const { provideGameView } = await import('../../composables/useGameView')
  const table = async (...codes: string[]) => {
    const w = mount(StatsQuality, { props: { archives: archivesOf(...codes) } })
    await flushPromises()
    return w
  }
  /** The view of a finished game, down to its analysis block. */
  const gameView = async (code: string) => {
    const w = mount(
      defineComponent({
        setup() {
          const { view } = useFinishedGame(() => code)
          provideGameView(view)
          return () => h(GameAnalysis)
        },
      }),
    )
    await flushPromises()
    return w
  }
  return { table, gameView }
}

beforeEach(() => {
  db.analyses.clear()
  db.summaries.clear()
  db.refuses = null
  computed.length = 0
  gate = Promise.resolve()
})

describe('the button of "Qualité du jeu"', () => {
  it('analyses the games of the selection, and says how many', async () => {
    const { table } = await open()
    const w = await table('AAAA', 'BBBB')
    expect(w.text()).toContain('0 partie analysée sur 2 dans cette sélection')
    const button = w.get('button.bg-gold')
    expect(button.text()).toBe('Analyser les 2 parties de cette sélection pas encore analysées')
    await button.trigger('click')
    await flushPromises()
    expect([...db.summaries.keys()]).toEqual(['AAAA', 'BBBB'])
    expect(w.text()).toContain('2 parties analysées sur 2 dans cette sélection')
    expect(w.text()).toContain('Toutes les parties de cette sélection sont analysées.')
  })

  it('counts again when the selection changes', async () => {
    db.summaries.set('AAAA', { code: 'AAAA', version: 1, players: {}, deals: 3 })
    const { table } = await open()
    const w = await table('AAAA')
    expect(w.find('button.bg-gold').exists()).toBe(false)
    await w.setProps({ archives: archivesOf('AAAA', 'GGGG') })
    expect(w.get('button.bg-gold').text()).toBe('Analyser la partie de cette sélection pas encore analysée')
  })
})

describe('a finished game analysed from its own view', () => {
  it('enters the table with its last deal, an analysis kept earlier included', async () => {
    db.analyses.set('AAAA', new Map([[2, [card('viv', 'good')]]]))
    const { table, gameView } = await open()
    const quality = await table('AAAA')
    expect(quality.text()).toContain('Aucune partie analysée dans cette sélection')

    const game = await gameView('AAAA')
    expect(game.get('button').text()).toContain('Analyser les 2 donnes restantes')
    await game.get('button').trigger('click')
    await flushPromises()
    expect(computed).toEqual([1, 3])
    expect(db.summaries.get('AAAA')).toMatchObject({ deals: 3, players: { viv: { best: 2, good: 1 } } })
    // The table, already on screen, takes the game without anything read again.
    expect(quality.text()).toContain('1 partie analysée sur 1 dans cette sélection')
    expect(quality.findAll('tbody tr').map((r) => r.text())).toHaveLength(2)
  })

  it('goes on when the view is left: one opened again meanwhile says where it is, then shows it', async () => {
    let release: () => void = () => {}
    gate = new Promise((r) => (release = r))
    const { gameView } = await open()
    const left = await gameView('AAAA')
    await left.get('button').trigger('click')
    left.unmount()
    const back = await gameView('AAAA')
    expect(back.get('[role="status"]').text()).toContain('Donne 1 sur 3')
    release()
    await flushPromises()
    expect(computed).toEqual([1, 2, 3])
    expect(back.text()).toContain('Les tournants de la partie')
    expect(db.summaries.has('AAAA')).toBe(true)
  })

  it('says that an analysis is not kept, and computes no other one for nothing', async () => {
    db.refuses = 'analysis'
    const { gameView } = await open()
    const game = await gameView('AAAA')
    await game.get('button').trigger('click')
    await flushPromises()
    expect(game.get('[role="alert"]').text()).toContain('n’a pas pu être gardée')
    expect(computed).toEqual([1])
    expect(db.summaries.size).toBe(0)
    // Nothing is shown as kept: the three deals are still to analyse.
    expect(game.get('button').text()).toContain('Analyser les 3 donnes')

    db.refuses = null
    await game.get('button').trigger('click')
    await flushPromises()
    expect(game.find('[role="alert"]').exists()).toBe(false)
    expect(db.summaries.has('AAAA')).toBe(true)
  })

  it('says that the summary is not kept, the analyses being', async () => {
    db.refuses = 'summary'
    const { table, gameView } = await open()
    const quality = await table('AAAA')
    const game = await gameView('AAAA')
    await game.get('button').trigger('click')
    await flushPromises()
    expect(db.analyses.get('AAAA')!.size).toBe(3)
    expect(game.get('[role="alert"]').text()).toContain('pas le bilan de la partie')
    expect(quality.text()).toContain('0 partie analysée sur 1')

    // The button of the table sums the game up, with nothing to compute.
    db.refuses = null
    computed.length = 0
    await quality.get('button.bg-gold').trigger('click')
    await flushPromises()
    expect(computed).toEqual([])
    expect(quality.text()).toContain('1 partie analysée sur 1')
  })
})
