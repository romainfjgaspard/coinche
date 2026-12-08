import { describe, expect, it } from 'vitest'
import {
  MILK_FLOOR,
  coconutLevel,
  coconutOf,
  dappleSpots,
  type LeafPlace,
  type LeafRhythm,
  LEAF_TUFT,
  leafLayout,
  milkEllipse,
  milkSurface,
  JUNGLE_TABLE,
  repainted,
  signLines,
} from '../jungle'
import type { Margin, TableFacts } from '../tableScene'
import { pcRail } from '../ambiances/kit'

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
  falls: [0, 0],
  gathered: null,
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
  falls: [0, 0],
  gathered: null,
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

describe('milkEllipse', () => {
  const opening = { cx: 340, cy: 360, rx: 180, ry: 70 }

  it('brims over the whole opening when full, and is gone when empty', () => {
    expect(milkEllipse(1, opening)).toEqual(opening)
    const empty = milkEllipse(0, opening)
    expect(empty.rx).toBe(0)
    expect(empty.ry).toBe(0)
  })

  it('goes down into the coconut seen in three quarters: narrower, and lower, as it sinks', () => {
    let last = milkEllipse(1, opening)
    for (const level of [0.8, 0.6, 0.4, 0.2]) {
      const e = milkEllipse(level, opening)
      expect(e.cx).toBe(opening.cx)
      expect(e.rx).toBeLessThan(last.rx)
      expect(e.ry / e.rx).toBeCloseTo(opening.ry / opening.rx, 5)
      expect(e.cy).toBeGreaterThan(last.cy)
      last = e
    }
    // Half full: as narrow as in a round bowl (`milkSurface`), its far edge below the rim's.
    const half = milkEllipse(0.5, opening)
    expect(half.rx / opening.rx).toBeCloseTo(milkSurface(0.5).radius, 5)
    expect(half.cy - half.ry).toBeGreaterThan(opening.cy - opening.ry)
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

describe('the Jungle table', () => {
  it("has a square table in a cane rail as thick as the Poker's padding, its stitching clear of it", () => {
    expect(JUNGLE_TABLE.corner).toBe(0)
    const rail = pcRail(16, 1, JUNGLE_TABLE)
    expect(rail).toEqual({ outward: 8, inward: 12, thickness: 36 })
    expect(JUNGLE_TABLE.stitch).toBeGreaterThan(rail.inward + 4)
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

describe('LEAF_TUFT', () => {
  it("lays one small tuft of leaves in each of a phone's side margins, coming straight in and biting into it", () => {
    const left = { box: { x: 0, y: 450, w: 44, h: 80 }, from: 'left' as const }
    const right = { box: { x: 346, y: 450, w: 44, h: 80 }, from: 'right' as const }
    const layout = leafLayout([left, right], 90, LEAF_TUFT)
    for (const margin of [left, right]) {
      const tuft = layout.filter((l) => l.margin === margin)
      expect(tuft.length).toBeGreaterThanOrEqual(2)
      expect(tuft.length).toBeLessThanOrEqual(3)
      for (const leaf of tuft) {
        // Within 30 degrees of straight in, from the middle of the side.
        const inward = margin.from === 'left' ? 90 : -90
        expect(Math.abs(leaf.angle - inward)).toBeLessThanOrEqual(30)
        expect(leaf.at.y).toBeCloseTo(margin.box.h / 2, 0)
      }
      // The longest bites across most of its margin, not a few pixels of it.
      const bite = Math.max(
        ...tuft.map((l) => (1 - 0.16) * l.length * Math.abs(Math.sin((l.angle * Math.PI) / 180))),
      )
      expect(bite).toBeGreaterThan(0.6 * margin.box.w)
    }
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
  /** A single leaf every 150 px, all as long, leaning a little either way in turn. */
  const even: LeafRhythm = {
    step: 150,
    corner: [{ shift: 0, turn: 0, reach: 1 }],
    groups: [[{ shift: 0, turn: -20, reach: 0.8 }], [{ shift: 0, turn: 20, reach: 0.8 }]],
  }

  it('leans a leaf in from a corner, between its two edges, and others along them, a step apart', () => {
    const box = { x: 0, y: 0, w: 600, h: 300 }
    const layout = leafLayout([{ box, from: 'bottom-left' }], 400, even)
    const [corner, ...rest] = layout
    expect(corner.at).toEqual({ x: 0, y: 300 })
    expect(near(corner.angle)).toBe(45)
    const bottom = rest.filter((l) => l.at.y === 300)
    const left = rest.filter((l) => l.at.x === 0)
    expect(bottom.map((l) => l.at.x)).toEqual([150, 300, 450])
    expect(left.map((l) => l.at.y)).toEqual([150])
    expect(bottom.length + left.length).toBe(rest.length)
    // Pointing into the screen, off the edge's normal by the rhythm's lean, in turn.
    expect(bottom.map((l) => near(l.angle))).toEqual([-20, 20, -20])
    // Counted from the bottom corner: its lean mirrored.
    expect(left.map((l) => near(l.angle))).toEqual([110])
    // Their stems off the screen, below it or left of it.
    for (const l of bottom) expect(l.stem.y).toBeGreaterThan(300)
    for (const l of left) expect(l.stem.x).toBeLessThan(0)
    for (const l of layout) expect(l.width).toBeCloseTo((l.length * 2) / 3, 5)
  })

  it('spreads leaves evenly along a side of the room, from under the header', () => {
    const box = { x: 170, y: -160, w: 550, h: 130 }
    const layout = leafLayout([{ box, from: 'top', open: [] }], 400, even)
    // In the margin's frame, from its top left corner.
    expect(layout.map((l) => near(l.at.x))).toEqual([91.667, 275, 458.333])
    for (const l of layout) expect(l.at.y).toBe(0)
    // Pointing down, into the room, the stem cut by the header.
    expect(layout.map((l) => near(l.angle))).toEqual([160, -160, 160])
    for (const l of layout) expect(l.stem.y).toBeLessThan(0)
  })

  it('keeps each leaf within its margin, but past the screen and the edge it leans in from', () => {
    const margins: Margin[] = [
      { box: { x: 0, y: 0, w: 600, h: 140 }, from: 'top-left', open: ['left'] },
      { box: { x: 0, y: 0, w: 120, h: 400 }, from: 'bottom-right' },
      { box: { x: 0, y: 0, w: 90, h: 300 }, from: 'left' },
      { box: { x: 0, y: 0, w: 400, h: 100 }, from: 'top', open: [] },
    ]
    const layout = leafLayout(margins, 1000, even)
    const of = (from: Margin['from']) => layout.filter((l) => l.margin.from === from).flatMap(corners)
    for (const c of of('top-left')) expect(c.x <= 600.001 && c.y <= 140.001).toBe(true)
    for (const c of of('bottom-right')) expect(c.x >= -0.001 && c.y >= -0.001).toBe(true)
    for (const c of of('left')) expect(c.x <= 90.001 && c.y >= -0.001 && c.y <= 300.001).toBe(true)
    for (const c of of('top')) expect(c.x >= -0.001 && c.x <= 400.001 && c.y <= 100.001).toBe(true)
  })

  it('makes each leaf its share of the wished length, the corner one first, the others in turn', () => {
    const rhythm: LeafRhythm = {
      step: 300,
      corner: [{ shift: 0, turn: 0, reach: 1 }],
      groups: [[{ shift: 0, turn: 0, reach: 0.5 }], [{ shift: 0, turn: 0, reach: 0.75 }]],
    }
    const layout = leafLayout([{ box: { x: 0, y: 0, w: 2000, h: 2000 }, from: 'top-left' }], 200, rhythm)
    const [corner, ...rest] = layout
    expect(corner.length).toBe(200)
    const top = rest.filter((l) => l.at.y === 0)
    expect(top.slice(0, 4).map((l) => l.length)).toEqual([100, 150, 100, 150])
  })

  it('lays small groups: their leaves side by side about their place, fanned, mirrored from the other end', () => {
    const tuft: LeafRhythm = {
      step: 200,
      corner: [
        { shift: 0, turn: -20, reach: 0.8 },
        { shift: 0, turn: 0, reach: 1 },
      ],
      groups: [
        [
          { shift: -0.1, turn: -15, reach: 0.6 },
          { shift: 0.1, turn: 15, reach: 0.7 },
        ],
      ],
    }
    const box = { x: 0, y: 0, w: 400, h: 100 }
    const left = leafLayout([{ box, from: 'bottom-left' }], 300, tuft)
    expect(left.map((l) => [near(l.at.x), near(l.angle)])).toEqual([
      [0, 25],
      [0, 45],
      [180, -15],
      [220, 15],
    ])
    const right = leafLayout([{ box, from: 'bottom-right' }], 300, tuft)
    expect(right.map((l) => [near(l.at.x), near(l.angle)])).toEqual([
      [400, -25],
      [400, -45],
      [220, 15],
      [180, -15],
    ])
  })

  it('leans the groups along an edge one way then the other, longer where the room is shallow', () => {
    const one = [{ shift: 0, turn: 0, reach: 1 }]
    const box = { x: 0, y: 0, w: 600, h: 100 }
    const upright = leafLayout([{ box, from: 'top', open: [] }], 500, {
      step: 200,
      corner: one,
      groups: [one],
    })
    const leaning = leafLayout([{ box, from: 'top', open: [] }], 500, {
      step: 200,
      corner: one,
      groups: [one],
      lean: 70,
    })
    expect(leaning.map((l) => near(l.angle))).toEqual([-110, 110, -110])
    // The middle one, clear of the margin's ends.
    expect(leaning[1].length).toBeGreaterThan(upright[1].length * 1.3)
  })

  it('stands a heliconia beside each bottom corner, among the three leaves taken in turn', () => {
    const box = { x: 0, y: 0, w: 600, h: 300 }
    const layout = leafLayout(
      [
        { box, from: 'bottom-left' },
        { box, from: 'bottom-right' },
        { box, from: 'top-left' },
      ],
      400,
      even,
    )
    const heliconias = layout.filter((l) => l.kind === 'heliconia')
    expect(heliconias.map((l) => [l.margin.from, l.at])).toEqual([
      ['bottom-left', { x: 150, y: 300 }],
      ['bottom-right', { x: 450, y: 300 }],
    ])
    const others = layout.filter((l) => l.kind !== 'heliconia')
    for (let i = 1; i < others.length; i++) expect(others[i].kind).not.toBe(others[i - 1].kind)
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
