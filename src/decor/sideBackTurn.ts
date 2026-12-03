/**
 * How a back lying in a side seat's stack is turned (docs/DECOR.md): a quarter turn, its
 * top towards the centre of the table, so that a picture faces the middle from both
 * sides. An SVG transform of the upright card, `width` × `height`, into the lying frame,
 * `height` wide and `width` high.
 */
export type SideSeat = 'left' | 'right'

export const sideBackTurn = (seat: SideSeat, width: number, height: number): string =>
  seat === 'left' ? `translate(${height} 0) rotate(90)` : `translate(0 ${width}) rotate(-90)`
