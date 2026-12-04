/**
 * The cards around the felt (docs/DECOR.md): the opponents' hands, as a fan of backs cut
 * by the edge of the screen, and the piles of tricks gathered, face down. Pure: the tables
 * place them, the components draw them.
 */

/** A point, or a step between two cards, in pixels. */
export interface Step {
  x: number
  y: number
}

/**
 * The slots of a fan of `total` cards still held when `remaining` are left: a card leaves
 * each end in turn (the far end first), so that the cards left in hand never move and the
 * fan stays centred within half a step.
 */
export function fanSlots(remaining: number, total: number): number[] {
  const n = Math.max(0, Math.min(total, remaining))
  const start = Math.floor((total - n) / 2)
  return Array.from({ length: n }, (_, i) => start + i)
}

/** The slot the last card played left empty, `remaining` cards being left; none from a whole hand. */
export function playedSlot(remaining: number, total: number): number | null {
  if (remaining >= total) return null
  const now = fanSlots(remaining, total)
  return fanSlots(remaining + 1, total).find((slot) => !now.includes(slot)) ?? null
}

/** The length of a fan of `total` slots: one card, and a step per other slot. */
export const fanLength = (card: number, step: number, total: number): number =>
  card + Math.max(0, total - 1) * step

/**
 * How much each trick of a pile is turned, in degrees, from the bottom one up: a little,
 * never twice the same way in a row, so that the edges of the tricks show and are counted.
 */
export const PILE_TILTS = [-2, 1.5, -1, 2.5, -2.5, 1, -1.5, 2] as const

/** How the card of the trick `index` (from the bottom) of a pile is turned, in degrees. */
export const pileTilt = (index: number): number =>
  PILE_TILTS[((index % PILE_TILTS.length) + PILE_TILTS.length) % PILE_TILTS.length]

/** The box a pile of `most` tricks needs, its cards `card` in size. */
export const pileExtent = (card: { w: number; h: number }, step: Step, most: number) => ({
  w: card.w + Math.abs(step.x) * Math.max(0, most - 1),
  h: card.h + Math.abs(step.y) * Math.max(0, most - 1),
})

/**
 * Where the card of the trick `index` (from the bottom) lies in the box of a pile of
 * `most` tricks: the bottom card in the corner the pile grows from, so that a full pile
 * fills its box.
 */
export function pileCardAt(step: Step, most: number, index: number): Step {
  const room = Math.max(0, most - 1)
  return {
    x: (step.x < 0 ? -step.x * room : 0) + index * step.x + 0,
    y: (step.y < 0 ? -step.y * room : 0) + index * step.y + 0,
  }
}

/**
 * The move of a card gathered: from where it lies on the felt, face up, to the top of its
 * pile, `to` away, face down, `scale` times its size and tilted as the pile's top. The card
 * turns over on the way (its back is its other face). Both ends list the same functions,
 * so that the browser interpolates each one.
 */
export function gatherFrames(to: Step, scale: number, tilt: number): [string, string] {
  const frame = (x: number, y: number, t: number, turn: number, s: number) =>
    `perspective(900px) translate(${x}px, ${y}px) rotate(${t}deg) rotateY(${turn}deg) scale(${s})`
  return [frame(0, 0, 0, 0, 1), frame(Math.round(to.x), Math.round(to.y), tilt, 180, scale)]
}
