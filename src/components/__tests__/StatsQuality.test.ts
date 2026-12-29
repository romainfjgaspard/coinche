// @vitest-environment happy-dom
/**
 * "Qualité du jeu" and what feeds it: the table ranks the players only as far as their bands
 * tell them apart, the button analyses the games of the selection and says how many, and a
 * game whose deals are all analysed from its own view enters the table.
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
/** What the analysis of a deal finds. */
const FOUND = [card('viv', 'best'), card('roux', 'blunder')]
let found: JudgedCard[] = FOUND
vi.mock('../../composables/analysisWorkers', () => ({
  analyzeInWorkers: (d: { number: number }) => {
    computed.push(d.number)
    const result = gate.then(() => found)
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
  found = FOUND
})

/** The figures of a player over one deal: the odds lost on each card at stake, and the cards without stake. */
function figures(losses: number[], noStake = 2) {
  const lost = losses.reduce((a, b) => a + b, 0)
  return {
    best: losses.filter((l) => l === 0).length + noStake,
    good: 0,
    inaccuracy: losses.filter((l) => l > 0 && l < 12).length,
    mistake: 0,
    blunder: losses.filter((l) => l >= 12).length,
    judged: losses.length + noStake,
    atStake: losses.length,
    oddsLost: lost,
    lostAtStake: lost,
    lostAtRandom: 20 * losses.length,
  }
}
type Figures = ReturnType<typeof figures>

/** A kept summary where each player has the given figures at every deal; `detail` off for one without them. */
function summarize(
  code: string,
  deals: number,
  players: (deal: number) => Record<string, Figures>,
  detail = true,
) {
  const byDeal = Array.from({ length: deals }, (_, i) => ({ deal: i + 1, players: players(i) }))
  const total: Record<string, Record<string, number>> = {}
  for (const d of byDeal)
    for (const [p, f] of Object.entries(d.players)) {
      const t = (total[p] ??= { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, oddsLost: 0 })
      for (const k of Object.keys(t)) t[k] += f[k as keyof Figures]
    }
  db.summaries.set(code, { code, version: 2, players: total, deals, ...(detail ? { byDeal } : {}) })
}
/** Easy and hard deals in turn: the same cards for whoever is given them. */
const sameCards = (deal: number): Figures => figures(deal % 3 ? [0, 0, 6] : [0, 25, 0, 8])

const rowsOf = (w: {
  findAll: (s: string) => { attributes: (n: string) => string | undefined; text: () => string }[]
}) =>
  w.findAll('[data-player]').map((r) => ({
    player: r.attributes('data-player'),
    standing: r.attributes('data-standing'),
    text: r.text(),
  }))

describe('the table of "Qualité du jeu"', () => {
  it('ranks nobody when the four play the same cards', async () => {
    summarize('AAAA', 60, (d) => ({
      romain: sameCards(d),
      benel: sameCards(d),
      viv: sameCards(d),
      roux: sameCards(d),
    }))
    const { table } = await open()
    const w = await table('AAAA')
    const rows = rowsOf(w)
    expect(rows.map((r) => r.standing)).toEqual(['level', 'level', 'level', 'level'])
    expect(w.text().match(/Pas encore départagés/g)).toHaveLength(1)
    expect(w.find('[aria-label^="rang"]').exists()).toBe(false)
    // 60 deals: 40 of three cards at stake and 20 of four, and two cards without stake in each.
    expect(rows[0].text).toContain('200')
    expect(rows[0].text).toContain('120')
  })

  it('sorts on the odds lost per card at stake, and ranks who stands alone', async () => {
    summarize('AAAA', 60, (d) => ({
      // Seldom wrong, but dearly; often wrong, but cheaply.
      romain: figures(d % 2 ? [40, 0, 0, 0, 0, 0] : [50, 0, 0, 0, 0, 0]),
      viv: figures(d % 2 ? [2, 2, 0] : [3, 3, 0]),
      benel: sameCards(d),
      roux: sameCards(d),
    }))
    const { table } = await open()
    const w = await table('AAAA')
    const rows = rowsOf(w)
    expect(rows.map((r) => [r.player, r.standing])).toEqual([
      ['viv', 'ranked'],
      ['benel', 'level'],
      ['roux', 'level'],
      ['romain', 'ranked'],
    ])
    expect(w.findAll('[aria-label^="rang"]').map((r) => r.text())).toEqual(['1', '4'])
    // The accuracy of the last one is the best of the table, and changes nothing to the order.
    const accuracy = (text: string) => Number(/(\d+)\s%$/.exec(text)![1])
    expect(accuracy(rows[3].text)).toBeGreaterThan(accuracy(rows[0].text))
  })

  it('greys the line of a player short of cards at stake, out of the ranking', async () => {
    summarize('AAAA', 60, (d) => ({
      romain: sameCards(d),
      benel: sameCards(d),
      ...(d < 5 ? { anna: figures([0, 0]) } : {}),
    }))
    const { table } = await open()
    const rows = rowsOf(await table('AAAA'))
    expect(rows.map((r) => [r.player, r.standing])).toEqual([
      ['romain', 'level'],
      ['benel', 'level'],
      ['anna', 'short'],
    ])
    expect(rows[2].text).toContain('pas assez de cartes')
  })

  it('counts the bots of one level as one player', async () => {
    summarize('AAAA', 60, (d) => ({
      romain: sameCards(d),
      'bot-basic-1': sameCards(d),
      'bot-basic-2': sameCards(d),
      'bot-basic-3': sameCards(d),
    }))
    const { table } = await open()
    expect(rowsOf(await table('AAAA'))).toHaveLength(2)
  })

  it('leaves out a game kept without its figures deal by deal, and says how many are', async () => {
    summarize('AAAA', 60, (d) => ({ romain: sameCards(d), benel: sameCards(d) }))
    summarize('BBBB', 60, () => ({ viv: figures([90]), roux: figures([90]) }), false)
    const { table } = await open()
    const w = await table('AAAA', 'BBBB')
    expect(w.text()).toContain('2 parties analysées sur 2 dans cette sélection')
    expect(rowsOf(w).map((r) => r.player)).toEqual(['romain', 'benel'])
    expect(w.text()).toContain("1 partie analysée sans le détail donne par donne n'entre pas dans ce tableau")
    expect((await table('AAAA')).text()).not.toContain('sans le détail donne par donne')
  })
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
    expect(quality.findAll('[data-player]')).toHaveLength(2)
  })

  it('shows what each one lost per card at stake beside their accuracy, with neither band nor rank', async () => {
    const decision = (player: string, quality: string, oddsLoss: number, odds: number[]): JudgedCard =>
      ({
        ...card(player, quality),
        card: 'As',
        bestOption: null,
        oddsLoss,
        options: odds.map((o) => ({ card: 'As', odds: o, points: 80 })),
      }) as JudgedCard
    found = [
      decision('viv', 'mistake', 20, [60, 50, 40]),
      decision('viv', 'best', 0, [70, 40]),
      // Every card gives the same odds: without stake.
      decision('viv', 'best', 0, [55, 55]),
      decision('roux', 'best', 0, [30, 40]),
    ]
    const { gameView } = await open()
    const game = await gameView('AAAA')
    await game.get('button').trigger('click')
    await flushPromises()
    const row = (p: string) =>
      game
        .get(`[data-player="${p}"]`)
        .findAll('td')
        .map((c) => c.text())
    // Three deals alike: 60 points lost over 6 cards at stake, and 3 cards without stake.
    expect(row('viv')).toEqual(['Viv', '10,0', '6', '3', '6', '0', '0', '3', '0', '67 %'])
    expect(row('roux')).toEqual(['Roux', '0,0', '3', '0', '3', '0', '0', '0', '0', '100 %'])
    expect(row('benel').slice(0, 2)).toEqual(['Benel', '—'])
    expect(game.find('[data-standing]').exists()).toBe(false)
    expect(game.text()).toContain('Une partie ne départage personne')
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
