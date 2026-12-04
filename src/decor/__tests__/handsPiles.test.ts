import { describe, expect, it } from 'vitest'
import {
  PILE_TILTS,
  fanLength,
  fanSlots,
  gatherFrames,
  pileCardAt,
  pileExtent,
  pileTilt,
  playedSlot,
} from '../handsPiles'

describe('fanSlots', () => {
  it('keeps every slot of a full hand', () => {
    expect(fanSlots(8, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('takes a card from each end in turn, so that the fan stays centred', () => {
    expect(fanSlots(7, 8)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(fanSlots(6, 8)).toEqual([1, 2, 3, 4, 5, 6])
    expect(fanSlots(5, 8)).toEqual([1, 2, 3, 4, 5])
    expect(fanSlots(1, 8)).toEqual([3])
    expect(fanSlots(0, 8)).toEqual([])
  })

  it('never moves the cards left in hand when one is played', () => {
    for (let n = 8; n > 0; n--) {
      const before = fanSlots(n, 8)
      const after = fanSlots(n - 1, 8)
      expect(after.every((slot) => before.includes(slot))).toBe(true)
      expect(before.length - after.length).toBe(1)
    }
  })

  it('holds a hand of any size within its slots', () => {
    expect(fanSlots(12, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(fanSlots(-1, 8)).toEqual([])
  })
})

describe('playedSlot', () => {
  it('names the slot the last card played left', () => {
    expect(playedSlot(7, 8)).toBe(7)
    expect(playedSlot(6, 8)).toBe(0)
    expect(playedSlot(0, 8)).toBe(3)
  })

  it('names none while the hand is whole', () => {
    expect(playedSlot(8, 8)).toBeNull()
  })
})

describe('fanLength', () => {
  it('spans one card and a step per other slot', () => {
    expect(fanLength(92, 51, 8)).toBe(92 + 7 * 51)
    expect(fanLength(92, 51, 1)).toBe(92)
  })
})

describe('pileTilt', () => {
  it('turns each trick a little, never twice the same way in a row', () => {
    const tilts = Array.from({ length: 8 }, (_, i) => pileTilt(i))
    expect(tilts).toEqual([...PILE_TILTS])
    tilts.slice(1).forEach((t, i) => expect(Math.sign(t)).not.toBe(Math.sign(tilts[i])))
    expect(Math.max(...tilts.map(Math.abs))).toBeLessThanOrEqual(4)
  })
})

describe('pileExtent', () => {
  it('measures the box a full pile of eight tricks needs, whichever way it steps', () => {
    expect(pileExtent({ w: 30, h: 43 }, { x: 4, y: -3 }, 8)).toEqual({ w: 30 + 28, h: 43 + 21 })
    expect(pileExtent({ w: 30, h: 43 }, { x: -4, y: 0 }, 8)).toEqual({ w: 58, h: 43 })
  })
})

describe('gatherFrames', () => {
  it('starts the card face up where it lies, and ends it face down on the top of its pile', () => {
    const [from, to] = gatherFrames({ x: 120, y: -40 }, 0.5, -2)
    expect(from).toBe('perspective(900px) translate(0px, 0px) rotate(0deg) rotateY(0deg) scale(1)')
    expect(to).toBe('perspective(900px) translate(120px, -40px) rotate(-2deg) rotateY(180deg) scale(0.5)')
  })

  it('lists the same functions at both ends, so that each one is interpolated', () => {
    const names = (t: string) => t.match(/[a-zA-Z]+(?=\()/g)
    const [from, to] = gatherFrames({ x: 3, y: 4 }, 0.3, 1)
    expect(names(from)).toEqual(names(to))
  })
})

describe('pileCardAt', () => {
  it('lays the bottom card in the corner the pile grows from, so that a full pile fills its box', () => {
    expect(pileCardAt({ x: 4, y: -3 }, 8, 0)).toEqual({ x: 0, y: 21 })
    expect(pileCardAt({ x: 4, y: -3 }, 8, 7)).toEqual({ x: 28, y: 0 })
    expect(pileCardAt({ x: -4, y: 3 }, 8, 0)).toEqual({ x: 28, y: 0 })
    expect(pileCardAt({ x: -4, y: 3 }, 8, 7)).toEqual({ x: 0, y: 21 })
  })
})
