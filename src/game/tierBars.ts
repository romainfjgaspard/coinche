/**
 * The bars of `TierBars.vue`: for each tier (80, 90… capot, générale), what a player took,
 * won and lost, and around it what he announced there. What is announced contains what is
 * played, which is what was won plus what was lost: one bar inside the other, on one scale.
 *
 * Every height is a share of the row's own entries, so that a player of ten games compares
 * with one of a hundred. Pure: no Vue, so that it is tested on its own.
 */

/** The entries of a player, or of a duo, tier by tier. */
export interface TierEntries {
  won: number[]
  lost: number[]
  /** His announcements, the ones that became his contract included */
  said?: number[]
}

/** The bars of one tier, as fractions of the full height; `rate` is null with nothing played. */
export interface TierBar {
  said: number
  won: number
  lost: number
  /** The share won of what was played at this tier, a whole percentage */
  rate: number | null
}

/** Under this many entries, a row does not set the scale: one contract alone is a bar of 100 %. */
export const LEAST_ENTRIES_FOR_SCALE = 10

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)

/**
 * The bars of every row. The highest one of the rows with enough entries fills the height,
 * and all rows share that scale; a row that would go over it is brought back to its own
 * highest bar. With `withSaid`, shares are taken of the announcements; without it, of what
 * was played, so that the bars take the whole height again.
 */
export function tierBars(rows: TierEntries[], withSaid: boolean): TierBar[][] {
  const shares = rows.map((r) => {
    const played = r.won.map((w, i) => w + r.lost[i])
    // A game archived without its announcements still counts its contracts, each of them announced.
    const outer = withSaid && r.said ? played.map((n, i) => Math.max(n, r.said![i])) : played
    const total = sum(outer)
    return { r, played, outer, total, top: total ? Math.max(...outer) / total : 0 }
  })
  const enough = shares.filter((s) => s.total >= LEAST_ENTRIES_FOR_SCALE)
  const common = Math.max(0, ...(enough.length ? enough : shares).map((s) => s.top))
  return shares.map(({ r, played, outer, total, top }) => {
    const full = total * Math.max(common, top)
    const height = (n: number): number => (full ? n / full : 0)
    return played.map((n, i) => ({
      said: withSaid && r.said ? height(outer[i]) : 0,
      won: height(r.won[i]),
      lost: height(r.lost[i]),
      rate: n ? Math.round((100 * r.won[i]) / n) : null,
    }))
  })
}
