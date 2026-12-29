/**
 * The whole percentages written in a row of a distribution grid (`DistributionGrid.vue`).
 *
 * Rounding each cell on its own makes a row lie: eight tiers of one contract each would
 * write eight « 13 % », 104 in all. Here a row is rounded as a whole, by the largest
 * remainder method: every cell takes the whole part of its share, and the points still
 * missing to 100 go to the cells that were cut the most. So:
 *
 * - the cells of a row add up to 100;
 * - with an outcome, made and failed add up to all, cell by cell, each one within a point
 *   of its exact share;
 * - as far as those two allow, the made cells add up to the rounded success rate of the row.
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

/** The percentages of one row: of all its entries, and of those won and lost when it has an outcome. */
export interface RowShares {
  all: number[]
  /** Won and lost: `wins[i] + losses[i]` is `all[i]`. Both empty without an outcome. */
  wins: number[]
  losses: number[]
}

/**
 * The percentages of a row whose cells count `counts` entries, of which `wins` were won:
 * every cell is a share of all the entries of the row.
 */
export function rowShares(counts: number[], wins?: number[]): RowShares {
  const all = largestRemainder(counts)
  const total = sum(counts)
  if (!wins || total <= 0) return { all, wins: [], losses: [] }

  const exactWon = wins.map((w) => (100 * w) / total)
  const exactLost = counts.map((c, i) => (100 * (c - wins[i])) / total)
  // What a made cell may write: its exact share rounded down or up, leaving the failed cell
  // its own exact share rounded down or up. There is always such a number, since the cell
  // of all the entries is itself the exact sum of both rounded down or up.
  const least = all.map((a, i) => Math.max(Math.floor(exactWon[i]), a - Math.ceil(exactLost[i])))
  const most = all.map((a, i) => Math.min(Math.ceil(exactWon[i]), a - Math.floor(exactLost[i])))
  const won = least.slice()
  // The made cells aim at the rounded success rate of the row, one point at a time, each
  // point going to the cell it brings closest to its exact share.
  const target = largestRemainder([sum(wins), total - sum(wins)])[0]
  const pick = (free: (i: number) => boolean, gain: (i: number) => number): number => {
    let best = -1
    for (let i = 0; i < won.length; i++) if (free(i) && (best < 0 || gain(i) > gain(best))) best = i
    return best
  }
  for (let missing = target - sum(won); missing !== 0; missing -= Math.sign(missing)) {
    const i =
      missing > 0
        ? pick(
            (k) => won[k] < most[k],
            (k) => exactWon[k] - won[k],
          )
        : pick(
            (k) => won[k] > least[k],
            (k) => won[k] - exactWon[k],
          )
    if (i < 0) break
    won[i] += Math.sign(missing)
  }
  return { all, wins: won, losses: all.map((a, i) => a - won[i]) }
}

/**
 * The text of a cell: « 12 % », « <1 % » when its entries round to nothing, nothing for an
 * empty cell.
 */
export function shareLabel(share: number, count: number): string {
  if (count <= 0) return ''
  return share < 1 ? '<1\u00a0%' : `${share}\u00a0%`
}
