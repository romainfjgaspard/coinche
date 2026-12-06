import { describe, expect, it } from 'vitest'
import { backTurn } from '../backTurn'

/** Where a point of the upright 100 × 144 card lands once the card is turned for a seat. */
function land(transform: string, x: number, y: number): [number, number] {
  const [, tx, ty, angle] = /translate\((\S+) (\S+)\) rotate\((\S+)\)/.exec(transform)!.map(Number)
  const a = (angle * Math.PI) / 180
  const round = (v: number) => Math.round(v * 1000) / 1000 + 0
  return [round(tx + x * Math.cos(a) - y * Math.sin(a)), round(ty + x * Math.sin(a) + y * Math.cos(a))]
}

describe('backTurn', () => {
  it('lays the card on the left seat with its top towards the centre, on the right', () => {
    const turn = backTurn('left', 100, 144)
    expect(land(turn, 50, 0)).toEqual([144, 50])
    expect(land(turn, 50, 144)).toEqual([0, 50])
  })

  it('lays the card on the right seat with its top towards the centre, on the left', () => {
    const turn = backTurn('right', 100, 144)
    expect(land(turn, 50, 0)).toEqual([0, 50])
    expect(land(turn, 50, 144)).toEqual([144, 50])
  })

  it("turns the card of my partner's seat upside down, its top towards the centre, below", () => {
    const turn = backTurn('top', 100, 144)
    expect(land(turn, 50, 0)).toEqual([50, 144])
    expect(land(turn, 50, 144)).toEqual([50, 0])
    expect(land(turn, 0, 0)).toEqual([100, 144])
  })

  it('keeps the whole card inside the lying frame, 144 wide and 100 high', () => {
    for (const seat of ['left', 'right'] as const) {
      const corners = [
        [0, 0],
        [100, 0],
        [0, 144],
        [100, 144],
      ].map(([x, y]) => land(backTurn(seat, 100, 144), x, y))
      expect(corners.map(([x]) => x).sort((a, b) => a - b)).toEqual([0, 0, 144, 144])
      expect(corners.map(([, y]) => y).sort((a, b) => a - b)).toEqual([0, 0, 100, 100])
    }
  })
})
