/**
 * How a back in another player's hand is turned (docs/DECOR.md), its top towards the
 * centre of the table, so that a picture faces the middle from every seat: a quarter turn
 * at a side seat, lying; half a turn at my partner's, upright. An SVG transform of the
 * upright card, `width` × `height`, into its frame: lying, `height` wide and `width` high.
 */
export type SideSeat = 'left' | 'right'
export type BackSeat = SideSeat | 'top'

/** A back at a side seat lies on its side; my partner's stands. */
export const lies = (seat: BackSeat | undefined): seat is SideSeat => seat === 'left' || seat === 'right'

export function backTurn(seat: BackSeat, width: number, height: number): string {
  if (seat === 'top') return `translate(${width} ${height}) rotate(180)`
  return seat === 'left' ? `translate(${height} 0) rotate(90)` : `translate(0 ${width}) rotate(-90)`
}
