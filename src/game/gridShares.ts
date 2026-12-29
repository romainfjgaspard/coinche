/**
 * The whole percentages written in a row of a distribution grid (`DistributionGrid.vue`).
 *
 * Rounding each cell on its own makes a row lie: eight tiers of one contract each would
 * write eight « 13 % », 104 in all. Here a row is rounded as a whole, by the largest
 * remainder method: every cell takes the whole part of its share, and the points still
 * missing to 100 go to the cells that were cut the most.
 *
 * Two cells with the same count may thus differ by a point; the tooltip gives the counts.
 * Pure: no Vue, so that it is tested on its own.
 */

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)

/**
 * Whole shares of `total`, in proportion to `values`: they add up to `total`, each within
 * a point of its exact share. Ties go to the first cell. All zeros when there is nothing
 * to share.
 */
export function largestRemainder(values: number[], total = 100): number[] {
  const whole = sum(values)
  if (whole <= 0) return values.map(() => 0)
  const shares = values.map((v) => Math.floor((total * v) / whole))
  const cut = values.map((v, i) => (total * v) / whole - shares[i])
  const order = values.map((_, i) => i).sort((a, b) => cut[b] - cut[a] || a - b)
  for (let k = 0, missing = total - sum(shares); k < missing; k++) shares[order[k]] += 1
  return shares
}

/**
 * The text of a cell: « 12 % », « <1 % » when its entries round to nothing, nothing for an
 * empty cell.
 */
export function shareLabel(share: number, count: number): string {
  if (count <= 0) return ''
  return share < 1 ? '<1\u00a0%' : `${share}\u00a0%`
}
