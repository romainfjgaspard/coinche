import { describe, expect, it } from 'vitest'
import {
  MILK_FLOOR,
  SHOWER_FADE_MS,
  SHOWER_MS,
  SHOWER_PERIOD_MS,
  coconutLevel,
  coconutOf,
  dappleSpots,
  type LeafPlace,
  leafLayout,
  milkSurface,
  nextWeatherChange,
  parrotLandings,
  rainDrops,
  repainted,
  showerAt,
  signLines,
} from '../jungle'
import type { Margin, TableFacts } from '../tableScene'

/** Me and my partner against the two on my sides; the left one takes 80, coinched. */
const facts: TableFacts = {
  players: 4,
  phase: 'playing',
  dealNumber: 6,
  seats: [
    { seat: 'me', index: 0 },
    { seat: 'left', index: 1 },
    { seat: 'top', index: 2 },
    { seat: 'right', index: 3 },
  ],
  sides: [
    { label: 'Nous', tone: 'us', score: 340, seat: null, initials: 'ROM VIV' },
    { label: 'Eux', tone: 'them', score: 260, seat: null, initials: 'BEN ROU' },
  ],
  stake: { value: 80, multiplier: 2, taker: 'left' },
  dealWinner: null,
  winners: [],
  falls: 0,
}
/** The enculette: three players, each their own side. */
const enculette: TableFacts = {
  players: 3,
  phase: 'playing',
  dealNumber: 3,
  seats: [
    { seat: 'me', index: 0 },
    { seat: 'left', index: 1 },
    { seat: 'right', index: 2 },
  ],
  sides: [
    { label: 'Romain', tone: 'player', score: 12, seat: 'me', initials: 'ROM' },
    { label: 'Benel', tone: 'player', score: 30, seat: 'left', initials: 'BEN' },
    { label: 'Maximilienne', tone: 'player', score: 7, seat: 'right', initials: 'MAX' },
  ],
  stake: null,
  dealWinner: null,
  winners: [],
  falls: 0,
}
const cocos = (f: TableFacts) => f.seats.map((s) => coconutOf(f, s))

describe('coconutLevel', () => {
  it('serves every coconut full before the first deal and at it', () => {
    for (const seat of [0, 1, 2, 3]) {
      expect(coconutLevel(0, seat)).toBe(1)
      expect(coconutLevel(1, seat)).toBe(1)
    }
  })

  it('lowers each coconut at every deal, each player at a pace of their own, down to a last sip', () => {
    for (const seat of [0, 1, 2, 3]) {
      for (let deal = 2; deal <= 10; deal++)
        expect(coconutLevel(deal, seat)).toBeLessThan(coconutLevel(deal - 1, seat))
      expect(coconutLevel(60, seat)).toBe(MILK_FLOOR)
    }
    expect(new Set([0, 1, 2, 3].map((seat) => coconutLevel(5, seat))).size).toBe(4)
  })

  it('is the same on every screen: the deal and the seat only', () => {
    expect(coconutLevel(7, 5)).toBe(coconutLevel(7, 1))
  })
})

describe('coconutOf', () => {
  it('keeps every coconut at the level of the deal while it is played', () => {
    expect(cocos(facts)).toEqual(
      facts.seats.map(({ index }) => ({ level: coconutLevel(6, index), pour: 'sip' })),
    )
  })

  it("empties the taker's coconut at once when they fall, once the deal is counted", () => {
    const fell = { ...facts, phase: 'scoring' as const, dealWinner: 0 }
    expect(cocos(fell).map((c) => c.pour)).toEqual(['sip', 'downed', 'sip', 'sip'])
    expect(coconutOf(fell, { seat: 'left', index: 1 }).level).toBe(0)
    const made = { ...facts, phase: 'scoring' as const, dealWinner: 1 }
    expect(cocos(made).map((c) => c.pour)).toEqual(['sip', 'sip', 'sip', 'sip'])
  })

  it('brings fresh coconuts to the losers at the end of the game, their round; the winners keep theirs', () => {
    const over = { ...facts, phase: 'finished' as const, dealWinner: 0, winners: [0] }
    expect(cocos(over).map((c) => c.pour)).toEqual(['sip', 'fresh', 'sip', 'fresh'])
    expect(coconutOf(over, { seat: 'right', index: 3 }).level).toBe(1)
    const lost = { ...enculette, phase: 'finished' as const, winners: [1] }
    expect(cocos(lost).map((c) => c.pour)).toEqual(['fresh', 'sip', 'fresh'])
  })
})

describe('milkSurface', () => {
  it('fills the bowl to its rim when full, and narrows the milk as it goes down the round bowl', () => {
    expect(milkSurface(1)).toEqual({ radius: 1, depth: 0 })
    expect(milkSurface(0)).toEqual({ radius: 0, depth: 1 })
    const half = milkSurface(0.5)
    expect(half.radius).toBeCloseTo(Math.sqrt(0.75), 5)
    expect(half.depth).toBe(0.5)
    for (let l = 0.1; l < 1; l += 0.1)
      expect(milkSurface(l).radius).toBeGreaterThan(milkSurface(l - 0.1).radius)
  })

  it('takes any level between empty and full', () => {
    expect(milkSurface(-1)).toEqual(milkSurface(0))
    expect(milkSurface(3)).toEqual(milkSurface(1))
  })
})

describe('parrotLandings', () => {
  it('keeps the parrot on its perch while the game goes on', () => {
    expect(parrotLandings(facts)).toEqual([])
    expect(parrotLandings({ ...facts, phase: 'scoring', dealWinner: 1 })).toEqual([])
  })

  it('lands it in front of the winners at the end of the game, mine first', () => {
    expect(parrotLandings({ ...facts, phase: 'finished', winners: [0] })).toEqual(['me', 'top'])
    expect(parrotLandings({ ...facts, phase: 'finished', winners: [1] })).toEqual(['left', 'right'])
    expect(parrotLandings({ ...enculette, phase: 'finished', winners: [2] })).toEqual(['right'])
  })
})

describe('signLines', () => {
  it('paints each side and its score, in the colours that carry a meaning', () => {
    expect(signLines(facts.sides)).toEqual([
      { label: 'Nous', figure: '340', tone: 'us' },
      { label: 'Eux', figure: '260', tone: 'them' },
    ])
  })

  it('cuts a long name of the enculette to fit the sign', () => {
    expect(signLines(enculette.sides).map((l) => l.label)).toEqual(['Romain', 'Benel', 'Maximil.'])
  })
})

describe('repainted', () => {
  it('repaints the figures that changed, never the ones found on opening the table', () => {
    expect(repainted(null, [340, 260])).toEqual([false, false])
    expect(repainted([340, 260], [340, 260])).toEqual([false, false])
    expect(repainted([340, 260], [420, 260])).toEqual([true, false])
    expect(repainted([340, 260], [0, 0])).toEqual([true, true])
  })
})

describe('showerAt', () => {
  it('rains now and then: once a period, for a while, the same moment on every screen', () => {
    const start = 7 * SHOWER_PERIOD_MS
    expect(showerAt(start - 1).raining).toBe(false)
    expect(showerAt(start + 1).raining).toBe(true)
    expect(showerAt(start + SHOWER_MS - 1).raining).toBe(true)
    expect(showerAt(start + SHOWER_MS).raining).toBe(false)
    expect(SHOWER_MS).toBeLessThan(SHOWER_PERIOD_MS / 4)
  })

  it('comes and goes softly: its strength rises and falls over the fade', () => {
    const start = 3 * SHOWER_PERIOD_MS
    expect(showerAt(start).strength).toBe(0)
    expect(showerAt(start + SHOWER_FADE_MS / 2).strength).toBeCloseTo(0.5, 5)
    expect(showerAt(start + SHOWER_MS / 2).strength).toBe(1)
    expect(showerAt(start + SHOWER_MS - SHOWER_FADE_MS / 2).strength).toBeCloseTo(0.5, 5)
    expect(showerAt(start + SHOWER_MS + 10).strength).toBe(0)
  })
})

describe('nextWeatherChange', () => {
  it('says how long until the shower starts, or until it stops', () => {
    const start = 5 * SHOWER_PERIOD_MS
    expect(nextWeatherChange(start - 1000)).toBe(1000)
    expect(nextWeatherChange(start + 1000)).toBe(SHOWER_MS - 1000)
    expect(nextWeatherChange(start + SHOWER_MS)).toBe(SHOWER_PERIOD_MS - SHOWER_MS)
  })
})

describe('leafLayout', () => {
  /** The corners of a leaf laid out, in its margin's frame: its stem, its tip, its width. */
  const corners = (l: LeafPlace) => {
    const a = (l.angle * Math.PI) / 180
    const d = { x: Math.sin(a), y: -Math.cos(a) }
    const n = { x: -d.y, y: d.x }
    return [0, l.length].flatMap((t) =>
      [-1, 1].map((side) => ({
        x: l.stem.x + t * d.x + (side * l.width * n.x) / 2,
        y: l.stem.y + t * d.y + (side * l.width * n.y) / 2,
      })),
    )
  }
  const near = (x: number) => Math.round(x * 1000) / 1000

  it('leans a leaf in from each corner along its margin, its stem off the screen, the three leaves in turn', () => {
    const box = { x: 0, y: 0, w: 300, h: 300 }
    const layout = leafLayout(
      (['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((from) => ({ box, from })),
      500,
    )
    expect(layout.map((l) => l.kind)).toEqual(['monstera', 'palm', 'banana', 'monstera'])
    expect(layout.map((l) => near(l.angle))).toEqual([135, -135, 45, -45])
    for (const l of layout) expect(l.width).toBeCloseTo((l.length * 2) / 3, 5)
    expect(layout[0].stem.x).toBeLessThan(0)
    expect(layout[0].stem.y).toBeLessThan(0)
    expect(layout[3].stem.x).toBeGreaterThan(300)
  })

  it('keeps each leaf within its margin, but for what lies off the screen', () => {
    const margins: Margin[] = [
      { box: { x: 0, y: 0, w: 600, h: 140 }, from: 'top-left' },
      { box: { x: 0, y: 0, w: 120, h: 400 }, from: 'bottom-right' },
      { box: { x: 0, y: 0, w: 90, h: 100 }, from: 'left' },
      { box: { x: 0, y: 0, w: 90, h: 100 }, from: 'right' },
    ]
    const [top, foot, left, right] = leafLayout(margins, 1000).map(corners)
    for (const c of top) expect(c.x <= 600.001 && c.y <= 140.001).toBe(true)
    for (const c of foot) expect(c.x >= -0.001 && c.y >= -0.001).toBe(true)
    for (const c of left) expect(c.x <= 90.001 && c.y >= -0.001 && c.y <= 100.001).toBe(true)
    for (const c of right) expect(c.x >= -0.001 && c.y >= -0.001 && c.y <= 100.001).toBe(true)
  })

  it('lays a leaf along a long margin rather than across it, and never longer than wished', () => {
    const [wide] = leafLayout([{ box: { x: 0, y: 0, w: 600, h: 140 }, from: 'top-left' }], 1000)
    expect(wide.angle).toBeGreaterThan(90)
    expect(wide.angle).toBeLessThan(115)
    const [side] = leafLayout([{ box: { x: 0, y: 0, w: 90, h: 100 }, from: 'left' }], 1000)
    expect(side.angle).toBe(90)
    const [small] = leafLayout([{ box: { x: 0, y: 0, w: 900, h: 900 }, from: 'top-left' }], 200)
    expect(small.length).toBe(200)
  })
})

describe('rainDrops', () => {
  it('scatters the same drops on every screen, each in its box, falling at its own pace', () => {
    const drops = rainDrops(30)
    expect(drops).toHaveLength(30)
    expect(rainDrops(30)).toEqual(drops)
    for (const d of drops) {
      expect(d.x).toBeGreaterThanOrEqual(0)
      expect(d.x).toBeLessThan(1)
      expect(d.delay).toBeGreaterThanOrEqual(0)
      expect(d.duration).toBeGreaterThan(0)
    }
    expect(new Set(drops.map((d) => d.delay)).size).toBeGreaterThan(20)
  })
})

describe('dappleSpots', () => {
  it('lays the same spots of light through the leaves on every screen, within the cloth', () => {
    const spots = dappleSpots(12)
    expect(spots).toEqual(dappleSpots(12))
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(0)
      expect(s.x).toBeLessThanOrEqual(1)
      expect(s.size).toBeGreaterThan(0)
    }
  })
})
