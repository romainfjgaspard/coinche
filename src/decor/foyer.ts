/**
 * What lives on the foyer's table between two deals (docs/DECOR.md): the glass in front
 * of each player goes down a little at every deal, and is poured again at the next game;
 * the ashtray fills up. Pure: the drawing is `ambiances/foyer/`. Nothing here moves while
 * a card is played: the levels change with the deal only.
 */

/** The last sip, left in the glass however long the game. */
export const BEER_FLOOR = 0.08
/** A full ashtray: the butts beyond are not drawn. */
export const MAX_BUTTS = 12

/** How much each seat drinks per deal: everyone at a pace of their own. */
const PACES = [0.075, 0.062, 0.069, 0.056] as const

/** The level of the glass at a seat (0 to 1), full before the first deal and at it. */
export function beerLevel(dealNumber: number, seat: number): number {
  const pace = PACES[((seat % PACES.length) + PACES.length) % PACES.length]
  const drunk = Math.max(0, dealNumber - 1) * pace
  return Math.max(BEER_FLOOR, Math.round((1 - drunk) * 1000) / 1000)
}

/** The butts in the ashtray: one more at every deal after the first. */
export function buttCount(dealNumber: number): number {
  return Math.min(MAX_BUTTS, Math.max(0, dealNumber - 1))
}
